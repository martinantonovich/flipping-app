"use client";

import { createClient } from "@/lib/supabase/client";
import ThemeToggle from "@/components/ThemeToggle";

export default function SinAcceso({ email, error }: { email: string; error?: string }) {
  return (
    <main className="auth">
      <ThemeToggle className="corner" />
      <div className="card">
        <h1>Sin acceso</h1>
        <p>
          Entraste como <b>{email}</b>, pero este usuario todavía no es administrador. Pedile a un administrador que te
          sume desde Ajustes &gt; Administradores.
        </p>
        {error && (
          <p className="note">
            Detalle técnico: {error}. Si dice “permission denied”, falta correr en Supabase el archivo
            supabase/migrations/0002_permisos.sql.
          </p>
        )}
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
