import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") || "/admin";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/admin";
  const supabase = await createSupabaseServerClient();
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      const adminEmail = String(process.env.TIMEOE_ADMIN_EMAIL || "").trim().toLowerCase();
      if (user?.email?.toLowerCase() === adminEmail && adminEmail) {
        return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
      }
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/admin/login?error=not_authorized", requestUrl.origin));
    }
  }
  return NextResponse.redirect(new URL("/admin/login?error=auth_failed", requestUrl.origin));
}
