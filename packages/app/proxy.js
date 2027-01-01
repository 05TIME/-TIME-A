import { NextResponse } from 'next/server';

function allowedOrigins() {
  const origins = new Set();
  for (const value of [
    process.env.TIMEOE_FRONTEND_ORIGIN,
    process.env.TIMEOE_APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    'https://05time.github.io'
  ]) {
    if (value) origins.add(value.replace(/\/$/, ''));
  }
  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  return origins;
}

function corsHeaders(request) {
  const origin = request.headers.get('origin');
  const allowed = allowedOrigins();
  const headers = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Timeoe-Worker-Secret',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
  if (origin && allowed.has(origin.replace(/\/$/, ''))) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function proxy(request) {
  const headers = corsHeaders(request);

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ['/api/:path*']
};
