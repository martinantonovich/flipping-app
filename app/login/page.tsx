"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function errorDeEnvio(error: { code?: string; status?: number; message: string }) {
  if (error.code === "over_email_send_rate_limit")
    return "Se llegó al límite de emails por hora. Esperá una hora y probá de nuevo.";
  if (error.code === "email_address_not_authorized")
    return "Supabase no puede mandar emails a esa dirección: falta configurar un servicio de email propio (ver README).";
  if (!error.status) return "No se pudo conectar con el servidor. Revisá tu conexión y que el proyecto de Supabase no esté pausado.";
  return `No se pudo mandar el email: ${error.message}`;
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [enviando, setEnviando] = useState(false);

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

  // Si el link del email no sirvió, la app vuelve acá con ?error=link
  useEffect(() => {
    if (new URLSearchParams(location.search).get("error") === "link") {
      setMsg(
        "El link del email no sirvió: puede estar vencido o ya usado, o lo abriste en otro navegador. Pedí uno nuevo y abrilo en este mismo navegador."
      );
    }
  }, []);

  async function olvide() {
    const mail = email.trim();
    if (!mail) {
      setMsg("Escribí tu email arriba y volvé a tocar “Olvidé mi contraseña”.");
      return;
    }
    setEnviando(true);
    setMsg("");
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(mail, {
        redirectTo: `${location.origin}/auth/callback?next=/cuenta`,
      });
      setMsg(
        error
          ? errorDeEnvio(error)
          : `Pedido enviado. Si ${mail} tiene usuario en la app, en unos minutos llega un email con un link para elegir una contraseña nueva. Revisá también el spam y abrí el link en este mismo navegador.`
      );
    } catch {
      setMsg("No se pudo pedir el email. Recargá la página y probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="auth">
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
            <input id="pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <div className="row sec">
          <button type="submit" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
          <button type="button" className="ghost" onClick={olvide} disabled={enviando}>
            {enviando ? "Enviando…" : "Olvidé mi contraseña"}
          </button>
        </div>
        {msg && <p className="note sec" role="status">{msg}</p>}
      </form>
    </main>
  );
}
