"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PasswordInput from "@/components/PasswordInput";
import ThemeToggle from "@/components/ThemeToggle";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setMsg(error.message === "Invalid login credentials" ? "Email o contraseña incorrectos." : error.message);
      return;
    }
    location.href = "/";
  }

  async function olvide() {
    if (!email.trim()) {
      setMsg("Escribí tu email arriba y volvé a tocar “Olvidé mi contraseña”.");
      return;
    }
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/auth/callback?next=/cuenta`,
    });
    setMsg(error ? error.message : "Te mandamos un email con un link para elegir una contraseña nueva.");
  }

  return (
    <main className="auth">
      <ThemeToggle className="corner" />
      <form className="card" onSubmit={entrar}>
        <div className="brand dark">
          <i></i>Flipping de propiedades
        </div>
        <h1>Entrar</h1>
        <div className="fgrid one">
          <div>
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="pass">Contraseña</label>
            <PasswordInput id="pass" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <div className="row sec">
          <button type="submit" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
          <button type="button" className="ghost" onClick={olvide}>
            Olvidé mi contraseña
          </button>
        </div>
        {msg && <p className="note sec">{msg}</p>}
      </form>
    </main>
  );
}
