import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getInternalAppUrl, readJson } from '../../lib/auth';
import { supabaseAdmin } from '../../lib/business-actions';

export async function POST(request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const parsed = await readJson(request);
    if (parsed.error) return parsed.error;
    const body = parsed.body || {};
    const objective = String(body.objective || '').trim();
    if (!objective) return NextResponse.json({ error: 'objective is required' }, { status: 400 });

    const requestedBusinessId = body.business_id || process.env.TIMEOE_DEFAULT_BUSINESS_ID || null;
    let businessId = requestedBusinessId;

    if (businessId) {
      const { data: membership, error: membershipError } = await supabaseAdmin
        .from('memberships')
        .select('business_id')
        .eq('business_id', businessId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (membershipError) throw membershipError;
      if (!membership) return NextResponse.json({ error: 'You are not a member of the requested business' }, { status: 403 });
    } else {
      const { data: membership, error: membershipError } = await supabaseAdmin
        .from('memberships')
        .select('business_id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (membershipError) throw membershipError;
      businessId = membership?.business_id || null;
    }

    if (!businessId) return NextResponse.json({ error: 'No business context. Initialize a TIMEŒ business first.' }, { status: 409 });

    const { data: command, error: commandError } = await supabaseAdmin.from('timeoe_commands').insert({ objective, business_id: businessId, status: 'QUEUED', plan: { source: 'timeoe-command-center', requested_by: user.id } }).select().single();
    if (commandError) throw commandError;

    const steps = [
      { task_key: 'plan', title: 'Decompose objective', dependencies: [], input: { objective } },
      { task_key: 'execute', title: 'Execute first action', dependencies: ['plan'], input: { objective } },
      { task_key: 'verify', title: 'Verify result', dependencies: ['execute'], input: { objective } },
      { task_key: 'adapt', title: 'Adapt next action', dependencies: ['verify'], input: { objective } }
    ];
    const tasks = [];
    for (const step of steps) {
      const { data: task, error } = await supabaseAdmin.from('timeoe_execution_tasks').insert({ command_id: command.id, business_id: businessId, task_key: step.task_key, title: step.title, dependencies: step.dependencies, state: 'QUEUED', attempts: 0, input: step.input }).select().single();
      if (error) throw error;
      tasks.push(task);
    }
    await supabaseAdmin.from('timeoe_events').insert({ command_id: command.id, event_type: 'COMMAND_RECEIVED', state: 'QUEUED', payload: { objective, requested_by: user.id } });
    await supabaseAdmin.from('timeoe_events').insert({ command_id: command.id, event_type: 'GRAPH_CREATED', state: 'QUEUED', payload: { task_count: tasks.length } });

    const workerSecret = process.env.TIMEOE_WORKER_SECRET;
    if (!workerSecret) throw new Error('TIMEOE_WORKER_SECRET is not configured');
    const executeUrl = `${getInternalAppUrl(request)}/api/commands/${command.id}/execute`;
    fetch(executeUrl, { method: 'POST', headers: { 'x-timeoe-worker-secret': workerSecret } }).catch(() => {});
    return NextResponse.json({ command, tasks, execution: 'STARTED' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Command creation failed' }, { status: 500 });
  }
}
