import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuthenticatedUser } from '../../../lib/auth';
import temporal from '../../../../engine/src/temporal.js';
import engine from '../../../../engine/src/index.js';

export const runtime = 'nodejs';

const MODES = new Set(['historical', 'forecast', 'causal', 'counterfactual']);
const MAX_ITEMS = 5000;
const MAX_NAME = 160;

function arrayOrEmpty(value) {
  return Array.isArray(value) ? value : [];
}

function buildAnalysisInput(mode, body) {
  if (mode === 'historical') return { events: arrayOrEmpty(body.events) };
  if (mode === 'forecast') return {
    points: arrayOrEmpty(body.points),
    horizon: body.horizon,
  };
  if (mode === 'causal') return {
    design: body.design || 'unknown',
    assumptions: arrayOrEmpty(body.assumptions),
    evidence: arrayOrEmpty(body.evidence),
  };
  return {
    baseline: body.baseline ?? null,
    intervention: body.intervention,
    assumptions: arrayOrEmpty(body.assumptions),
  };
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase server credentials are not configured');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function POST(request) {
  let supabase;
  let runId = null;
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const body = await request.json();
    const chamberId = String(body.chamber_id || '').trim();
    const mode = String(body.mode || '').trim();
    const name = String(body.name || '').trim();

    if (!chamberId) return NextResponse.json({ error: 'chamber_id is required' }, { status: 400 });
    if (!MODES.has(mode)) return NextResponse.json({ error: 'mode must be historical, forecast, causal, or counterfactual' }, { status: 400 });
    if (!name || name.length > MAX_NAME) return NextResponse.json({ error: 'name must contain 1 to 160 characters' }, { status: 400 });

    const events = arrayOrEmpty(body.events);
    const points = arrayOrEmpty(body.points);
    const assumptions = arrayOrEmpty(body.assumptions);
    const evidence = arrayOrEmpty(body.evidence);
    const provenance = arrayOrEmpty(body.provenance);
    if ([events, points, assumptions, evidence, provenance].some(items => items.length > MAX_ITEMS)) {
      return NextResponse.json({ error: 'Input arrays cannot exceed 5,000 items' }, { status: 413 });
    }

    supabase = getAdminClient();
    const { data: chamber, error: chamberError } = await supabase
      .from('timeoe_chambers')
      .select('id, owner_id, business_id, status')
      .eq('id', chamberId)
      .eq('owner_id', user.id)
      .maybeSingle();
    if (chamberError) throw chamberError;
    if (!chamber) return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });
    if (chamber.status === 'archived') return NextResponse.json({ error: 'Archived chambers cannot run analyses' }, { status: 409 });

    const analysisInput = buildAnalysisInput(mode, { ...body, events, points, assumptions, evidence });
    const { data: scenario, error: scenarioError } = await supabase
      .from('timeoe_scenarios')
      .insert({
        chamber_id: chamber.id,
        owner_id: user.id,
        name,
        mode,
        time_range: body.time_range && typeof body.time_range === 'object' ? body.time_range : {},
        events,
        variables: arrayOrEmpty(body.variables),
        assumptions,
        evidence,
        status: 'ready',
      })
      .select()
      .single();
    if (scenarioError) throw scenarioError;

    const { data: run, error: runError } = await supabase
      .from('timeoe_simulation_runs')
      .insert({
        scenario_id: scenario.id,
        owner_id: user.id,
        mode,
        status: 'RUNNING',
        inputs: analysisInput,
        provenance,
        assumptions,
        model_version: mode === 'forecast' ? 'timeoe-temporal-baseline/0.1.0' : 'timeoe-' + mode + '/0.1.0',
        started_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (runError) throw runError;
    runId = run.id;

    const commandEngine = new engine.TimeoeEngine({
      workers: {
        'temporal-analysis': async () => temporal.runTemporalAnalysis(mode, analysisInput),
      },
    });
    const command = commandEngine.command({ mode, scenario_id: scenario.id, run_id: run.id });
    const [task] = commandEngine.plan(command.commandId, [
      { name: 'Execute temporal analysis', worker: 'temporal-analysis', dependencies: [] },
    ]);
    await commandEngine.runReady();
    if (task.state !== engine.STATES.VERIFIED) {
      throw new Error(task.error || 'Command engine did not verify the temporal analysis task');
    }
    const analysis = task.result;
    const executionGraph = commandEngine.graph.snapshot();
    const { data: completedRun, error: completeError } = await supabase
      .from('timeoe_simulation_runs')
      .update({
        status: 'COMPLETED',
        model_version: analysis.model_version,
        result: analysis.result,
        uncertainty: analysis.uncertainty,
        limitations: analysis.limitations,
        completed_at: new Date().toISOString(),
      })
      .eq('id', run.id)
      .eq('owner_id', user.id)
      .select()
      .single();
    if (completeError) throw completeError;

    return NextResponse.json({
      chamber_id: chamber.id,
      scenario,
      run: completedRun,
      analysis,
      command_handoff: {
        accepted: true,
        command_id: command.commandId,
        execution: 'completed',
        task_count: executionGraph.tasks.length,
        verified_tasks: executionGraph.tasks.filter(item => item.state === engine.STATES.VERIFIED).length,
        audit_events: executionGraph.events,
        approval_required_for_external_actions: true,
      },
    }, { status: 201 });
  } catch (error) {
    if (supabase && runId) {
      await supabase.from('timeoe_simulation_runs').update({
        status: 'FAILED',
        error: error.message || 'Analysis failed',
        completed_at: new Date().toISOString(),
      }).eq('id', runId).catch(() => {});
    }
    const message = error?.message || 'Temporal analysis failed';
    const status = message.includes('credentials are not configured') ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const chamberId = new URL(request.url).searchParams.get('chamber_id');
    if (!chamberId) return NextResponse.json({ error: 'chamber_id is required' }, { status: 400 });

    const supabase = getAdminClient();
    const { data: chamber, error: chamberError } = await supabase
      .from('timeoe_chambers')
      .select('id')
      .eq('id', chamberId)
      .eq('owner_id', user.id)
      .maybeSingle();
    if (chamberError) throw chamberError;
    if (!chamber) return NextResponse.json({ error: 'Chamber not found' }, { status: 404 });

    const { data: scenarios, error: scenariosError } = await supabase
      .from('timeoe_scenarios')
      .select('id')
      .eq('chamber_id', chamber.id)
      .eq('owner_id', user.id);
    if (scenariosError) throw scenariosError;
    const scenarioIds = (scenarios || []).map(item => item.id);
    if (!scenarioIds.length) return NextResponse.json({ runs: [] });

    const { data, error } = await supabase
      .from('timeoe_simulation_runs')
      .select('id, scenario_id, mode, status, model_version, result, uncertainty, limitations, error, created_at, started_at, completed_at')
      .eq('owner_id', user.id)
      .in('scenario_id', scenarioIds)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return NextResponse.json({ runs: data || [] });
  } catch (error) {
    return NextResponse.json({ error: error?.message || 'Unable to load analysis runs' }, { status: 500 });
  }
}
