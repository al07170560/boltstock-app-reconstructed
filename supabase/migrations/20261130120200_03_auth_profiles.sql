-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 03: autenticación, perfiles y reglas de integridad
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- No se crean usuarios ni contraseñas. `auth.users` sigue siendo la única
-- fuente de identidad y la administra Supabase Auth. Este archivo:
--   1. Define helpers seguros para consultar el rol desde las políticas RLS.
--   2. Protege el perfil contra autoascensos de privilegios.
--   3. Mantiene `actualizado_en` al día.
--   4. Valida reglas de negocio que la base debe garantizar.
--
-- Todas las funciones SECURITY DEFINER usan `set search_path = ''` y
-- referencias calificadas para evitar ataques por search_path.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helpers de autorización
-- ----------------------------------------------------------------------------

-- Devuelve true solo si el usuario del JWT tiene un perfil activo.
-- Se usa en todas las políticas para revocar acceso al desactivar una cuenta.
create or replace function public.fn_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.perfiles p
    where p.id = (select auth.uid())
      and p.activo
  );
$$;

comment on function public.fn_usuario_activo() is
  'Indica si auth.uid() tiene perfil activo. Helper de RLS, no expone datos.';

-- Rol efectivo del usuario autenticado. Devuelve NULL si no tiene perfil o
-- está inactivo. El rol NUNCA se lee de metadata editable por el cliente.
create or replace function public.fn_rol_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.perfiles p
  where p.id = (select auth.uid())
    and p.activo;
$$;

comment on function public.fn_rol_actual() is
  'Rol efectivo (owner/manager/worker) del usuario autenticado según public.perfiles.';

create or replace function public.fn_es_dueno()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.fn_rol_actual() = 'owner';
$$;

create or replace function public.fn_es_gestor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.fn_rol_actual() in ('owner', 'manager');
$$;

comment on function public.fn_es_gestor() is
  'True para dueño o gerente activo; habilita costos y administración de catálogo.';

-- ----------------------------------------------------------------------------
-- actualizado_en automático
-- ----------------------------------------------------------------------------
create or replace function public.fn_marcar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

comment on function public.fn_marcar_actualizado() is
  'Trigger: mantiene actualizado_en sin depender del cliente.';

drop trigger if exists trg_empresa_actualizado on public.empresa;
create trigger trg_empresa_actualizado
  before update on public.empresa
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_plantas_actualizado on public.plantas;
create trigger trg_plantas_actualizado
  before update on public.plantas
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_perfiles_actualizado on public.perfiles;
create trigger trg_perfiles_actualizado
  before update on public.perfiles
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_maquinas_actualizado on public.maquinas;
create trigger trg_maquinas_actualizado
  before update on public.maquinas
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_piezas_actualizado on public.piezas;
create trigger trg_piezas_actualizado
  before update on public.piezas
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_pedidos_actualizado on public.pedidos;
create trigger trg_pedidos_actualizado
  before update on public.pedidos
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_costos_piezas_actualizado on public.costos_piezas;
create trigger trg_costos_piezas_actualizado
  before update on public.costos_piezas
  for each row execute function public.fn_marcar_actualizado();

drop trigger if exists trg_costos_maquinas_actualizado on public.costos_maquinas;
create trigger trg_costos_maquinas_actualizado
  before update on public.costos_maquinas
  for each row execute function public.fn_marcar_actualizado();

-- ----------------------------------------------------------------------------
-- Límite de 1 a 3 plantas por empresa
-- La app impone MAX_PLANTAS = 3 y exige al menos una planta.
-- ----------------------------------------------------------------------------
create or replace function public.fn_validar_limite_plantas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total_plantas integer;
begin
  -- Serializa las altas de la misma empresa: dos inserciones simultáneas no
  -- pueden leer el mismo conteo y superar el límite de 3.
  perform pg_advisory_xact_lock(hashtextextended(new.empresa_id::text, 0::bigint));

  select count(*)
    into total_plantas
    from public.plantas
   where empresa_id = new.empresa_id;

  if total_plantas >= 3 then
    raise exception 'La empresa ya tiene el máximo de 3 plantas.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create or replace function public.fn_validar_minimo_plantas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total_plantas integer;
begin
  -- Mismo bloqueo que en el alta, para que dos bajas simultáneas no dejen la
  -- empresa sin plantas.
  perform pg_advisory_xact_lock(hashtextextended(old.empresa_id::text, 0::bigint));

  select count(*)
    into total_plantas
    from public.plantas
   where empresa_id = old.empresa_id;

  if total_plantas <= 1 then
    raise exception 'Debe existir al menos una planta en la empresa.'
      using errcode = '23514';
  end if;

  return old;
end;
$$;

drop trigger if exists trg_plantas_limite on public.plantas;
create trigger trg_plantas_limite
  before insert on public.plantas
  for each row execute function public.fn_validar_limite_plantas();

drop trigger if exists trg_plantas_minimo on public.plantas;
create trigger trg_plantas_minimo
  before delete on public.plantas
  for each row execute function public.fn_validar_minimo_plantas();

-- ----------------------------------------------------------------------------
-- Protección de perfiles
-- Impide que un usuario se asigne owner/manager modificando su propia fila,
-- y evita que un gerente ascienda a trabajadores.
-- ----------------------------------------------------------------------------
create or replace function public.fn_proteger_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_rol text;
begin
  -- Columnas inmutables incluso para administradores.
  if new.id is distinct from old.id
     or new.empresa_id is distinct from old.empresa_id
     or new.creado_en is distinct from old.creado_en then
    raise exception 'No se pueden modificar id, empresa_id ni creado_en del perfil.'
      using errcode = '42501';
  end if;

  -- service_role o SQL administrativo: sin JWT de usuario final.
  if (select auth.uid()) is null then
    return new;
  end if;

  actor_rol := public.fn_rol_actual();
  if actor_rol is null then
    raise exception 'El perfil del usuario no está activo o no existe.'
      using errcode = '42501';
  end if;

  -- Cualquier usuario solo puede cambiar su propio nombre visible.
  -- new.nombre NO entra en esta condición a propósito: es el único campo que
  -- sí se permite cambiar sobre la propia fila.
  if old.id = (select auth.uid()) then
    if new.rol is distinct from old.rol
       or new.activo is distinct from old.activo
       or new.planta_id is distinct from old.planta_id
       or new.nombre_usuario is distinct from old.nombre_usuario then
      raise exception 'Solo puedes actualizar tu nombre desde tu propio perfil.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Gerente: solo perfiles de trabajadores y sin cambiar el usuario.
  if actor_rol = 'manager' then
    if old.rol <> 'worker' or new.rol <> 'worker' then
      raise exception 'Un gerente solo puede administrar perfiles de trabajadores.'
        using errcode = '42501';
    end if;
    if new.nombre_usuario is distinct from old.nombre_usuario then
      raise exception 'El nombre de usuario solo lo puede cambiar el dueño o el administrador.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if actor_rol <> 'owner' then
    raise exception 'No tienes permiso para modificar este perfil.'
      using errcode = '42501';
  end if;

  -- Dueño: máximo una cuenta owner y no puede dejar la empresa sin dueño.
  if new.rol = 'owner' and old.rol <> 'owner' then
    if exists (
      select 1 from public.perfiles
       where rol = 'owner' and id <> new.id
    ) then
      raise exception 'Ya existe una cuenta de dueño en la empresa.'
        using errcode = '23514';
    end if;
  end if;

  if old.rol = 'owner' and new.rol <> 'owner' then
    raise exception 'No se puede quitar el rol de dueño; usa el script administrativo de transferencia.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function public.fn_proteger_perfil() is
  'Impide autoascensos de rol y cambios de identidad; el dueño conserva la administración.';

drop trigger if exists trg_perfiles_proteger on public.perfiles;
create trigger trg_perfiles_proteger
  before update on public.perfiles
  for each row execute function public.fn_proteger_perfil();

-- ----------------------------------------------------------------------------
-- Transiciones de estado de pedidos
-- La app solo permite cancelar o confirmar un pedido "En proceso".
-- Un pedido cerrado no puede reabrirse ni cambiar de planta/código.
-- ----------------------------------------------------------------------------
create or replace function public.fn_validar_transicion_pedido()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.planta_id is distinct from old.planta_id
     or new.codigo is distinct from old.codigo
     or new.fecha_creacion is distinct from old.fecha_creacion then
    raise exception 'No se pueden modificar planta, código ni fecha de creación de un pedido.'
      using errcode = '42501';
  end if;

  if new.estado is distinct from old.estado then
    if old.estado <> 'En proceso' then
      raise exception 'El pedido % ya está cerrado y no puede cambiar de estado.', old.codigo
        using errcode = '23514';
    end if;

    if new.estado not in ('Confirmado', 'Cancelado') then
      raise exception 'Transición de estado no permitida.'
        using errcode = '23514';
    end if;

    if new.estado = 'Confirmado' then
      new.fecha_recepcion := coalesce(new.fecha_recepcion, current_date);
      new.fecha_cancelacion := null;
    else
      new.fecha_cancelacion := coalesce(new.fecha_cancelacion, current_date);
      new.fecha_recepcion := null;
    end if;
  end if;

  if new.estado = 'En proceso'
     and (new.fecha_recepcion is not null or new.fecha_cancelacion is not null) then
    raise exception 'Un pedido en proceso no puede tener fecha de recepción ni de cancelación.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_pedidos_transicion on public.pedidos;
create trigger trg_pedidos_transicion
  before update on public.pedidos
  for each row execute function public.fn_validar_transicion_pedido();

-- ----------------------------------------------------------------------------
-- Catálogo de piezas
-- Los trabajadores solo pueden mover el stock (recepción/mantenimiento),
-- no renombrar, cambiar SKU ni reasignar piezas.
-- ----------------------------------------------------------------------------
create or replace function public.fn_proteger_catalogo_pieza()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or public.fn_rol_actual() in ('owner', 'manager') then
    return new;
  end if;

  if new.maquina_id is distinct from old.maquina_id
     or new.sku is distinct from old.sku
     or new.nombre is distinct from old.nombre
     or new.stock_minimo is distinct from old.stock_minimo
     or new.unidad is distinct from old.unidad
     or new.tamano is distinct from old.tamano
     or new.creado_en is distinct from old.creado_en then
    raise exception 'Solo el stock puede modificarse sin rol de dueño o gerente.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_piezas_catalogo on public.piezas;
create trigger trg_piezas_catalogo
  before update on public.piezas
  for each row execute function public.fn_proteger_catalogo_pieza();

-- ----------------------------------------------------------------------------
-- Coherencia mantenimiento <-> pieza
-- La pieza reemplazada debe pertenecer a la máquina intervenida.
-- ----------------------------------------------------------------------------
create or replace function public.fn_validar_pieza_mantenimiento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.pieza_id is not null and not exists (
    select 1
      from public.piezas p
     where p.id = new.pieza_id
       and p.maquina_id = new.maquina_id
  ) then
    raise exception 'La pieza indicada no pertenece a la máquina del mantenimiento.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_mantenimientos_pieza on public.mantenimientos;
create trigger trg_mantenimientos_pieza
  before insert or update of pieza_id, maquina_id on public.mantenimientos
  for each row execute function public.fn_validar_pieza_mantenimiento();
