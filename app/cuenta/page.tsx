"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import PasswordInput from "@/components/PasswordInput";
import ThemeToggle from "@/components/ThemeToggle";

export default function Cuenta() {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [msg, setMsg] = useState("");

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (p1.length < 8) return setMsg("Usá al menos 8 caracteres.");
    if (p1 !== p2) return setMsg("Las dos contraseñas no coinciden.");
    const { error } = await createClient().auth.updateUser({ password: p1 });
    setMsg(error ? error.message : "Listo, tu contraseña quedó cambiada.");
    if (!error) setTimeout(() => (location.href = "/"), 1200);
  }

  return (
    <main className="auth">
      <ThemeToggle className="corner" />
      <form className="card" onSubmit={guardar}>
        <h1>Cambiar contraseña</h1>
        <div className="fgrid one">
          <div>
            <label htmlFor="p1">Contraseña nueva</label>
            <PasswordInput id="p1" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
          </div>
          <div>
            <label htmlFor="p2">Repetila</label>
            <PasswordInput id="p2" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
          </div>
        </div>
        <div className="row sec">
          <button type="submit">Guardar</button>
          <a href="/">Volver a la app</a>
        </div>
        {msg && <p className="note sec">{msg}</p>}
      </form>
    </main>
  );
}
