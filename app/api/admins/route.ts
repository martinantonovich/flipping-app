import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, getAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

// Lista de administradores
export async function GET() {
  if (!(await getAdmin())) return err("No autorizado", 401);
  const db = createAdminClient();
  const { data, error } = await db.from("profiles").select("id,email,nombre,is_admin,created_at").order("created_at");
  if (error) return err(error.message, 500);
  return NextResponse.json(data);
}

// Hacer administrador a alguien: crea el usuario con una contraseña inicial (o, si ya existe, le da acceso).
export async function POST(req: NextRequest) {
  if (!(await getAdmin())) return err("No autorizado", 401);
  const { email, password, nombre } = await req.json().catch(() => ({}));
  const mail = String(email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(mail)) return err("Email inválido");
  const db = createAdminClient();

  const { data: ya } = await db.from("profiles").select("id").ilike("email", mail).maybeSingle();
  if (ya) {
    const { error } = await db.from("profiles").update({ is_admin: true }).eq("id", ya.id);
    if (error) return err(error.message, 500);
    return NextResponse.json({ ok: true, existente: true });
  }
  if (String(password ?? "").length < 8) return err("La contraseña inicial tiene que tener al menos 8 caracteres");
  const { data, error } = await db.auth.admin.createUser({
    email: mail,
    password: String(password),
    email_confirm: true,
    user_metadata: { nombre: String(nombre ?? "").trim() || mail.split("@")[0] },
  });
  if (error || !data.user) return err(error?.message ?? "No se pudo crear el usuario", 500);
  const { error: e2 } = await db
    .from("profiles")
    .upsert({ id: data.user.id, email: mail, nombre: String(nombre ?? "").trim() || mail.split("@")[0], is_admin: true });
  if (e2) return err(e2.message, 500);
  return NextResponse.json({ ok: true });
}

// Quitar el acceso (borra el usuario; los datos que cargó quedan)
export async function DELETE(req: NextRequest) {
  const yo = await getAdmin();
  if (!yo) return err("No autorizado", 401);
  const { id } = await req.json().catch(() => ({}));
  if (!id) return err("Falta el usuario");
  if (id === yo.id) return err("No podés quitarte el acceso a vos mismo");
  const db = createAdminClient();
  const { error } = await db.auth.admin.deleteUser(String(id));
  if (error) return err(error.message, 500);
  return NextResponse.json({ ok: true });
}
