import { NextResponse } from 'next/server';
import { createBusinessAction } from '../../lib/business-actions';
import { readJson, requireBusinessMember } from '../../lib/auth';

export async function POST(request) {
  try {
    const parsed = await readJson(request);
    if (parsed.error) return parsed.error;
    const body = parsed.body || {};
    const { business_id, command_id = null, task_id = null, action_type, provider = 'internal', payload = {}, amount = 0, currency = 'USD' } = body;
    if (!business_id || !action_type) return NextResponse.json({ error: 'business_id and action_type are required' }, { status: 400 });

    const access = await requireBusinessMember(request, business_id);
    if (access.error) return access.error;

    const action = await createBusinessAction({
      businessId: business_id,
      commandId: command_id,
      taskId: task_id,
      actionType: action_type,
      provider,
      payload,
      amount,
      currency,
      requestedBy: access.user.id
    });
    return NextResponse.json({ action, status: action.status, approval_required: action.requires_approval });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Unable to create business action' }, { status: 500 });
  }
}
