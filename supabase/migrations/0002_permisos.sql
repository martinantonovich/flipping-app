-- Permisos de acceso a las tablas para la API de Supabase.
-- Desde 2026, Supabase ya no da acceso automático a las tablas nuevas: hay que otorgarlo a mano.
-- Igual sigue valiendo la seguridad por filas (RLS): un usuario que no es administrador no ve nada.
-- Se puede correr más de una vez sin problema.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on table
  public.proyectos, public.proveedores, public.movimientos, public.cotizaciones, public.config
  to authenticated, service_role;

-- profiles: el navegador solo lee; altas y cambios de administradores los hace el servidor
grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

grant execute on function public.is_admin() to authenticated, service_role;

-- Los visitantes sin sesión (anon) no tienen acceso a nada
revoke all on table
  public.profiles, public.proyectos, public.proveedores, public.movimientos, public.cotizaciones, public.config
  from anon;
