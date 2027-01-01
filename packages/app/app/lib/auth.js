import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from './business-actions';

function getAuthClient() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

export function secretsMatch(provided, expected) {
  if (!provided || !expected) return false;
  const left = createHash('sha256').update(String(provided)).digest();
  const right = createHash('sha256').update(String(expected)).digest();
  return timingSafeEqual(left, right);
}

export async function getAuthenticatedUser(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return null;
  const client = getAuthClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export function workerAuthorized(request) {
  return secretsMatch(request.headers.get('x-timeoe-worker-secret'), process.env.TIMEOE_WORKER_SECRET);
}

export function getInternalAppUrl(request) {
  const configured = process.env.TIMEOE_APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, '');
  return new URL(request.url).origin;
}

function originOf(value) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isInternalAdapterUrl(adapterUrl, request) {
  if (!adapterUrl) return false;
  let parsed;
  try {
    parsed = new URL(adapterUrl, getInternalAppUrl(request));
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;

  const allowedOrigins = new Set();
  for (const value of [
    process.env.TIMEOE_APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_TIMEOE_API_URL,
    getInternalAppUrl(request),
    request?.url,
  ]) {
    const origin = originOf(value);
    if (origin) allowedOrigins.add(origin);
  }

  if (!allowedOrigins.has(parsed.origin)) return false;
  return parsed.pathname === '/api/adapters' || parsed.pathname.startsWith('/api/adapters/');
}

export async function requireBusinessMember(request, businessId) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return { error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }
  if (!businessId) {
    return { error: NextResponse.json({ error: 'business_id is required' }, { status: 400 }) };
  }
  const { data: membership, error } = await supabaseAdmin
    .from('memberships')
    .select('id,role,business_id')
    .eq('business_id', businessId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  if (!membership) {
    return { error: NextResponse.json({ error: 'Business access denied' }, { status: 403 }) };
  }
  return { user, membership };
}

export async function readJson(request) {
  try {
    return { body: await request.json() };
  } catch {
    return { error: NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) };
  }
}
