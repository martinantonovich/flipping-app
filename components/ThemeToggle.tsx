"use client";

import { useEffect, useState } from "react";

/** Botón para cambiar entre tema claro (predeterminado) y oscuro. Se recuerda en este navegador. */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [tema, setTema] = useState<"light" | "dark">("light");
  useEffect(() => {
    setTema(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);
  const cambiar = () => {
    const t = tema === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("flip.theme", t);
    } catch {}
    setTema(t);
  };
  return (
    <button
      type="button"
      className={"theme " + className}
      onClick={cambiar}
      aria-label={tema === "dark" ? "Pasar a tema claro" : "Pasar a tema oscuro"}
      title={tema === "dark" ? "Tema claro" : "Tema oscuro"}
    >
      {tema === "dark" ? "☀" : "☾"}
    </button>
  );
}
