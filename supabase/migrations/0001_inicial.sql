-- Flipping de propiedades: esquema inicial
-- Correr una sola vez en Supabase > SQL Editor (o con `supabase db push`).

-- ---------- Usuarios / administradores ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  nombre text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- ¿El usuario actual es administrador? (security definer para que RLS no se llame a sí misma)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Al crear un usuario en Auth se crea su perfil. El PRIMER usuario queda como administrador;
-- los siguientes los hace administradores otro admin desde la app (Ajustes > Administradores).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, nombre, is_admin)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    not exists (select 1 from public.profiles where is_admin)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Por si ya había usuarios creados antes de correr esta migración
insert into public.profiles (id, email, nombre, is_admin)
select u.id, u.email, split_part(u.email, '@', 1), false
from auth.users u
on conflict (id) do nothing;
update public.profiles set is_admin = true
where id = (select id from public.profiles order by created_at limit 1)
  and not exists (select 1 from public.profiles where is_admin);

-- ---------- Datos ----------
create table if not exists public.proyectos (
  id text primary key,
  nombre text not null default 'Proyecto',
  datos jsonb not null default '{}'::jsonb,   -- tipo, dirección, zona, m², socios, venta, comparables, presupuesto, escenarios…
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.proveedores (
  id text primary key,
  nombre text not null,
  rubro text,
  tel text,
  email text,
  notas text,
  created_at timestamptz not null default now()
);

create table if not exists public.movimientos (
  id text primary key,
  proyecto_id text not null references public.proyectos (id) on delete cascade,
  tipo text not null default 'gasto' check (tipo in ('gasto', 'aporte')),
  fecha date not null,
  rubro text,
  detalle text,
  monto numeric not null default 0,
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  tipo_dolar text check (tipo_dolar in ('blue', 'mep', 'oficial')),
  cotizacion numeric not null default 0,          -- $ por US$ usada en este pago (editable)
  pago text,                                        -- socio que pagó / aportó, o "Caja del proyecto"
  medio text,                                       -- efectivo, transferencia, tarjeta, cheque
  proveedor_id text references public.proveedores (id) on delete set null,
  estado text check (estado in ('pagado', 'pendiente', 'cuotas')),
  vencimiento date,
  cuota text,
  comprobante jsonb,                                -- {path, name} en el bucket "comprobantes"
  orden bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists movimientos_proyecto_idx on public.movimientos (proyecto_id, fecha);
create index if not exists movimientos_proveedor_idx on public.movimientos (proveedor_id);

-- Cotización de venta del dólar por día. fuente = 'auto' (la trae el servidor) o 'manual' (la cargaste vos;
-- la actualización automática nunca pisa una manual).
create table if not exists public.cotizaciones (
  fecha date not null,
  tipo text not null check (tipo in ('blue', 'mep', 'oficial')),
  valor numeric not null check (valor > 0),
  fuente text not null default 'manual' check (fuente in ('auto', 'manual')),
  updated_at timestamptz not null default now(),
  primary key (fecha, tipo)
);

-- Configuración general (una sola fila): rubros, plantilla de gastos de venta, medios de pago, módulos opcionales…
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  datos jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.config (id) values (1) on conflict do nothing;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists proyectos_touch on public.proyectos;
create trigger proyectos_touch before update on public.proyectos for each row execute function public.touch_updated_at();
drop trigger if exists movimientos_touch on public.movimientos;
create trigger movimientos_touch before update on public.movimientos for each row execute function public.touch_updated_at();
drop trigger if exists config_touch on public.config;
create trigger config_touch before update on public.config for each row execute function public.touch_updated_at();

-- ---------- Seguridad (RLS): solo administradores leen y escriben ----------
alter table public.profiles enable row level security;
alter table public.proyectos enable row level security;
alter table public.proveedores enable row level security;
alter table public.movimientos enable row level security;
alter table public.cotizaciones enable row level security;
alter table public.config enable row level security;

drop policy if exists "perfil propio o admin" on public.profiles;
create policy "perfil propio o admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
-- Altas, bajas y cambios de admin se hacen solo desde el servidor (clave secreta), nunca desde el navegador.

do $$
declare t text;
begin
  foreach t in array array['proyectos', 'proveedores', 'movimientos', 'cotizaciones', 'config'] loop
    execute format('drop policy if exists "solo admins" on public.%I', t);
    execute format(
      'create policy "solo admins" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------- Comprobantes (archivos privados) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('comprobantes', 'comprobantes', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "comprobantes admins" on storage.objects;
create policy "comprobantes admins" on storage.objects
  for all to authenticated
  using (bucket_id = 'comprobantes' and public.is_admin())
  with check (bucket_id = 'comprobantes' and public.is_admin());

-- ---------- Tiempo real: que los cambios de un socio se vean al instante en la pantalla de otro ----------
do $$
declare t text;
begin
  foreach t in array array['proyectos', 'proveedores', 'movimientos', 'cotizaciones', 'config'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
