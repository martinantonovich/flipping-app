import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, getAdmin } from "@/lib/supabase/server";
import { actualizarCotizaciones, haceDias } from "@/lib/cotizaciones";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Cron diario de Vercel (ver vercel.json). Vercel manda "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const r = await actualizarCotizaciones(createAdminClient(), haceDias(10));
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Botones "Actualizar ahora" y "Traer historial" de Ajustes (solo administradores).
export async function POST(req: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(body?.desde ?? "") ? body.desde : haceDias(10);
  try {
    const r = await actualizarCotizaciones(createAdminClient(), desde);
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
