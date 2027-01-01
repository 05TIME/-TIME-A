"use client";
import { useState } from "react";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not send sign-in link.");
      setMessage("A secure sign-in link has been sent if the administrator email is eligible. Check your inbox.");
    } catch (error) { setMessage(error.message || "Sign-in could not be started."); }
    finally { setBusy(false); }
  }
  return (
    <main className="forex-admin-shell">
      <a className="forex-admin-brand" href="/">TIMEŒ <span>ADMIN</span></a>
      <section className="forex-admin-panel">
        <div className="forex-eyebrow">RESTRICTED ACCESS · PREVIEW</div>
        <h1>Administrator sign in</h1>
        <p>Enter the approved administrator email. A one-time secure sign-in link will be sent to that inbox.</p>
        <form onSubmit={submit}>
          <label htmlFor="admin-email">ADMIN EMAIL</label>
          <input id="admin-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <button type="submit" disabled={busy}>{busy ? "SENDING…" : "SEND SECURE SIGN-IN LINK"}</button>
        </form>
        {message && <p className="forex-admin-message" role="status">{message}</p>}
        <small>Only the configured administrator email is permitted. No password is requested here.</small>
      </section>
    </main>
  );
}
