import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/business-actions';
import { getAuthenticatedUser, getInternalAppUrl, requireBusinessMember } from '../../../../lib/auth';

async function emit(command, eventType, state, payload = {}) {
  const { error } = await supabaseAdmin.from('timeoe_events').insert({ command_id: command.id, event_type: eventType, state, payload });
  if (error) throw error;
}

export async function POST(request, { params }) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const { id } = await params;
    const { data: command, error: commandError } = await supabaseAdmin.from('timeoe_commands').select('*').eq('id', id).single();
    if (commandError) throw commandError;

    const access = await requireBusinessMember(request, command.business_id);
    if (access.error) return access.error;

    const { data: actions, error: actionError } = await supabaseAdmin
      .from('timeoe_business_actions')
      .select('*')
      .eq('command_id', command.id)
      .order('created_at', { ascending: true });
    if (actionError) throw actionError;

    const waiting = (actions || []).filter((a) => ['PENDING_APPROVAL', 'WAITING', 'EXECUTING'].includes(a.status));
    if (waiting.length) {
      return NextResponse.json({ command_id: command.id, status: 'WAITING', blocking_actions: waiting.map((a) => ({ id: a.id, status: a.status, action_type: a.action_type })) }, { status: 409 });
    }

    const failed = (actions || []).filter((a) => a.status === 'FAILED');
    if (failed.length) return NextResponse.json({ command_id: command.id, status: 'FAILED', failed_actions: failed.map((a) => a.id) }, { status: 409 });

    await supabaseAdmin.from('timeoe_commands').update({ status: 'RUNNING' }).eq('id', command.id);
    await emit(command, 'COMMAND_RESUMED', 'RUNNING', { command_id: command.id, resumed_by: user.id });

    const executeUrl = `${getInternalAppUrl(request)}/api/commands/${command.id}/execute`;
    const workerSecret = process.env.TIMEOE_WORKER_SECRET;
    if (!workerSecret) throw new Error('TIMEOE_WORKER_SECRET is not configured');
    const response = await fetch(executeUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'x-timeoe-worker-secret': workerSecret } });
    const result = await response.json().catch(() => ({}));
    return NextResponse.json(result, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Command resume failed' }, { status: 500 });
  }
}
