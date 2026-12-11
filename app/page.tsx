import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import FlipApp from "@/components/FlipApp";
import SinAcceso from "@/components/SinAcceso";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: prof, error } = await supabase
    .from("profiles")
    .select("is_admin,nombre")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!prof?.is_admin) return <SinAcceso email={data.user.email ?? ""} error={error?.message} />;
  return <FlipApp userId={data.user.id} email={data.user.email ?? ""} />;
}
