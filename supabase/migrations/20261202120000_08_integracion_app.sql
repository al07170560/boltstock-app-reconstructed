-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 08: integración de la app (cuentas desde el APK, PIN de
-- trabajadores y Realtime)
-- ============================================================================
-- Alcance:
--   1. Tabla privada con el hash del PIN de los trabajadores. No es accesible
--      con las llaves públicas: RLS habilitado sin políticas y privilegios
--      revocados. Solo `service_role` (Edge Functions) puede leerla/escribirla.
--   2. `fn_bootstrap_dueno`: crea el perfil del primer usuario autenticado como
--      dueño. Solo funciona mientras no exista ningún perfil, así que no puede
--      usarse para escalar privilegios después del arranque.
--   3. Publicación de Realtime para que los cambios de Supabase lleguen a la
--      app sin recargar manualmente.
--
-- No elimina columnas ni datos existentes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Credenciales PIN de trabajadores
-- El PIN nunca se guarda en claro: la Edge Function almacena un hash PBKDF2.
-- ----------------------------------------------------------------------------
create table if not exists public.credenciales_trabajador (
  perfil_id          uuid primary key references public.perfiles (id) on delete cascade,
  pin_hash           text not null,
  pin_actualizado_en timestamptz not null default now(),
  intentos_fallidos  integer not null default 0 check (intentos_fallidos >= 0),
  bloqueado_hasta    timestamptz,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);

alter table public.credenciales_trabajador enable row level security;

revoke all on public.credenciales_trabajador from anon, authenticated;
grant all on public.credenciales_trabajador to service_role;

comment on table public.credenciales_trabajador is
  'Hash PBKDF2 del PIN de trabajadores. Sin políticas RLS: solo service_role (Edge Functions) accede.';

drop trigger if exists trg_credenciales_actualizado on public.credenciales_trabajador;
create trigger trg_credenciales_actualizado
  before update on public.credenciales_trabajador
  for each row execute function public.fn_marcar_actualizado();

-- ----------------------------------------------------------------------------
-- 2. Bootstrap del primer dueño
-- La cuenta se crea desde el APK (Auth). Después del alta, el usuario llama a
-- esta función para obtener su perfil de dueño. Si ya existe cualquier perfil,
-- la función rechaza la operación: el alta posterior pasa por un
-- administrador.
-- ----------------------------------------------------------------------------
create or replace function public.fn_bootstrap_dueno(
  p_nombre text,
  p_nombre_usuario text
)
returns public.perfiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_empresa uuid;
  v_planta uuid;
  v_perfil public.perfiles%rowtype;
  v_usuario text := lower(trim(coalesce(p_nombre_usuario, '')));
begin
  if v_uid is null then
    raise exception 'Se requiere una sesión autenticada para crear la cuenta inicial.'
      using errcode = '42501';
  end if;

  -- Serializa dos bootstraps simultáneos.
  perform pg_advisory_xact_lock(hashtextextended('boltstock.bootstrap.dueno', 0));

  if exists (select 1 from public.perfiles) then
    raise exception 'Ya existe una cuenta inicial. Pide a un administrador que te agregue al equipo.'
      using errcode = '23514';
  end if;

  if v_usuario !~ '^[a-z0-9][a-z0-9._-]{2,39}$' then
    raise exception 'El nombre de usuario debe tener entre 3 y 40 caracteres: letras minúsculas, números, punto, guion o guion bajo.'
      using errcode = '22023';
  end if;

  select id into v_empresa
    from public.empresa
   order by creado_en
   limit 1;

  select id into v_planta
    from public.plantas
   where empresa_id = v_empresa
   order by codigo
   limit 1;

  if v_empresa is null or v_planta is null then
    raise exception 'Faltan los datos base de empresa o planta para crear el perfil.'
      using errcode = 'P0002';
  end if;

  insert into public.perfiles (
    id, empresa_id, planta_id, rol, nombre, nombre_usuario, activo
  )
  values (
    v_uid,
    v_empresa,
    v_planta,
    'owner',
    coalesce(nullif(trim(p_nombre), ''), v_usuario),
    v_usuario,
    true
  )
  returning * into v_perfil;

  return v_perfil;
end;
$$;

revoke all on function public.fn_bootstrap_dueno(text, text) from public, anon;
grant execute on function public.fn_bootstrap_dueno(text, text) to authenticated;

comment on function public.fn_bootstrap_dueno(text, text) is
  'Crea el perfil de dueño del primer usuario autenticado. Rechaza la operación si ya existe cualquier perfil.';

-- ----------------------------------------------------------------------------
-- 3. Realtime
-- Las tablas operativas se publican para que la app reciba cambios sin
-- recargar. `replica identity full` permite reconstruir la fila completa en
-- eventos de UPDATE/DELETE.
-- ----------------------------------------------------------------------------
do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'empresa', 'plantas', 'perfiles', 'maquinas', 'piezas',
    'costos_piezas', 'costos_maquinas', 'mermas', 'mantenimientos',
    'pedidos', 'pedido_items'
  ]
  loop
    if not exists (
      select 1
        from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = v_tabla
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_tabla);
    end if;
  end loop;
end;
$$;

alter table public.empresa          replica identity full;
alter table public.plantas          replica identity full;
alter table public.perfiles         replica identity full;
alter table public.maquinas         replica identity full;
alter table public.piezas           replica identity full;
alter table public.costos_piezas    replica identity full;
alter table public.costos_maquinas  replica identity full;
alter table public.mermas           replica identity full;
alter table public.mantenimientos   replica identity full;
alter table public.pedidos          replica identity full;
alter table public.pedido_items     replica identity full;
