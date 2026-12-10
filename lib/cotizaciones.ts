import type { SupabaseClient } from "@supabase/supabase-js";

type Tipo = "blue" | "mep" | "oficial";
// Nombre de cada dólar en las APIs ("bolsa" = MEP)
const CASAS: Record<string, Tipo> = { blue: "blue", bolsa: "mep", oficial: "oficial" };

type Fila = { fecha: string; tipo: Tipo; valor: number };

const hoyAR = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

async function getJson(url: string) {
  const r = await fetch(url, { cache: "no-store", headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  return r.json();
}

/** Historial diario (precio de venta) de argentinadatos.com */
async function historial(desde: string): Promise<Fila[]> {
  const out: Fila[] = [];
  for (const [casa, tipo] of Object.entries(CASAS)) {
    const arr = (await getJson(`https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`)) as Array<{
      fecha: string;
      venta: number;
    }>;
    for (const x of arr) {
      const fecha = String(x.fecha).slice(0, 10);
      if (fecha >= desde && Number(x.venta) > 0) out.push({ fecha, tipo, valor: Number(x.venta) });
    }
  }
  return out;
}

/** Valor del día de dolarapi.com (se actualiza durante el día) */
async function delDia(): Promise<Fila[]> {
  const arr = (await getJson("https://dolarapi.com/v1/dolares")) as Array<{ casa: string; venta: number }>;
  const fecha = hoyAR();
  return arr
    .filter((x) => CASAS[x.casa] && Number(x.venta) > 0)
    .map((x) => ({ fecha, tipo: CASAS[x.casa], valor: Number(x.venta) }));
}

/**
 * Trae cotizaciones desde `desde` (YYYY-MM-DD) hasta hoy y las guarda como fuente 'auto'.
 * Nunca pisa una cotización cargada a mano.
 */
export async function actualizarCotizaciones(db: SupabaseClient, desde: string) {
  const errores: string[] = [];
  const porClave = new Map<string, Fila>();
  try {
    for (const f of await historial(desde)) porClave.set(f.fecha + "|" + f.tipo, f);
  } catch (e) {
    errores.push("historial: " + (e as Error).message);
  }
  try {
    for (const f of await delDia()) porClave.set(f.fecha + "|" + f.tipo, f);
  } catch (e) {
    errores.push("del día: " + (e as Error).message);
  }

  const manuales = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cotizaciones")
      .select("fecha,tipo")
      .eq("fuente", "manual")
      .gte("fecha", desde)
      .range(from, from + 999);
    if (error) throw error;
    data.forEach((r) => manuales.add(r.fecha + "|" + r.tipo));
    if (data.length < 1000) break;
  }

  const filas = [...porClave.entries()]
    .filter(([k]) => !manuales.has(k))
    .map(([, f]) => ({ ...f, fuente: "auto", updated_at: new Date().toISOString() }));

  for (let i = 0; i < filas.length; i += 500) {
    const { error } = await db.from("cotizaciones").upsert(filas.slice(i, i + 500), { onConflict: "fecha,tipo" });
    if (error) throw error;
  }
  return { guardadas: filas.length, errores };
}

export function haceDias(n: number) {
  const d = new Date(Date.now() - n * 864e5);
  return d.toISOString().slice(0, 10);
}
