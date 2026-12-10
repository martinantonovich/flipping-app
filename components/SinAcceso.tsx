"use client";

import { createClient } from "@/lib/supabase/client";

export default function SinAcceso({ email }: { email: string }) {
  return (
    <main className="auth">
      <div className="card">
        <h1>Sin acceso</h1>
        <p>
          Entraste como <b>{email}</b>, pero este usuario todavía no es administrador. Pedile a un administrador que te
          sume desde Ajustes &gt; Administradores.
        </p>
        <button
          onClick={async () => {
            await createClient().auth.signOut();
            location.href = "/login";
          }}
        >
          Salir
        </button>
      </div>
    </main>
  );
}
