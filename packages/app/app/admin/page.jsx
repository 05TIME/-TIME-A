import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const adminEmail = String(process.env.TIMEOE_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!user || !adminEmail || user.email?.toLowerCase() !== adminEmail) redirect("/admin/login");
  return (
    <main className="forex-admin-shell">
      <nav className="forex-admin-nav">
        <a className="forex-admin-brand" href="/">TIMEŒ <span>COMMAND</span></a>
        <form action="/api/admin/logout" method="post"><button className="forex-admin-signout" type="submit">SIGN OUT</button></form>
      </nav>
      <section className="forex-admin-panel forex-admin-dashboard">
        <div className="forex-eyebrow">PRIMARY ADMINISTRATOR · AUTHENTICATED SESSION</div>
        <h1>TIMEŒ Control</h1>
        <p className="forex-admin-identity">{user.email}</p>
        <div className="forex-admin-status-grid">
          <article><small>ACCESS CONTROL</small><strong>EMAIL ALLOWLIST</strong><span>Server-verified session</span></article>
          <article><small>ENVIRONMENT</small><strong>PREVIEW</strong><span>Production remains unchanged</span></article>
          <article><small>MARKET EXECUTION</small><strong>DISABLED</strong><span>Paper/research mode only</span></article>
        </div>
        <h2>Administrator foundation</h2>
        <ul>
          <li>Secure email sign-in and server-side identity verification.</li>
          <li>Administrator identity is restricted to the configured allowlist.</li>
          <li>Database helper <code>public.is_timeoe_admin()</code> is available for future Row Level Security policies.</li>
        </ul>
        <p className="forex-admin-note">User management, operational controls, audit history and Gmail notifications are not enabled yet. They require separate scoped implementation and testing.</p>
        <a className="forex-admin-back" href="/forex">OPEN FOREX DASHBOARD →</a>
      </section>
    </main>
  );
}
