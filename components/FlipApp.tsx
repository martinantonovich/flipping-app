"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import ThemeToggle from "@/components/ThemeToggle";

let started = false;

export default function FlipApp({ userId, email }: { userId: string; email: string }) {
  useEffect(() => {
    if (started) return;
    started = true;
    import("@/lib/flip/app.js").then((m) => m.start({ supabase: createClient(), userId, email }));
  }, [userId, email]);

  return (
    <>
      <header>
        <div className="hrow">
          <div className="brand">
            <i></i>Flipping de propiedades
          </div>
          <div className="pick">
            <select id="psel" aria-label="Proyecto"></select>
            <button id="bnew" type="button">
              + Proyecto
            </button>
            <ThemeToggle className="hdr" />
          </div>
        </div>
        <nav id="nav"></nav>
      </header>
      <div id="banner"></div>
      <main id="main">
        <p className="mut">Cargando datos…</p>
      </main>
      <div id="toast" role="status"></div>
      <dialog id="dlg">
        <form method="dialog" id="dlgf"></form>
      </dialog>
    </>
  );
}
