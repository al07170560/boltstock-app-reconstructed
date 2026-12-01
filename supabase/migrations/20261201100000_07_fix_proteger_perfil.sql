-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 07: corregir fn_proteger_perfil (bloqueaba el propio nombre)
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- La migración 03 definió fn_proteger_perfil() con una condición invertida:
-- incluía `new.nombre is distinct from old.nombre` entre las razones para
-- rechazar la actualización de la propia fila, cuando el nombre es
-- precisamente el único campo que un usuario sí debe poder cambiar en su
-- propio perfil (ver docs/database/05_matriz_permisos.md, sección 3.1, y el
-- comentario original de esa misma función: "Cualquier usuario solo puede
-- cambiar su propio nombre visible").
--
-- Efecto del error: cualquier usuario autenticado que intentara cambiar su
-- propio nombre recibía "Solo puedes actualizar tu nombre desde tu propio
-- perfil." (SQLSTATE 42501) en vez de que la operación se permitiera.
--
-- Encontrado al ejecutar supabase/tests/03_rls_test.sql contra un proyecto
-- Supabase real (caso "trabajador debe poder cambiar su nombre").
--
-- Esta migración solo reemplaza el cuerpo de la función con
-- CREATE OR REPLACE FUNCTION; no se toca el trigger ni ninguna otra regla.
-- ============================================================================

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
  -- sí se permite cambiar sobre la propia fila. (Corregido en esta migración;
  -- antes bloqueaba justo ese cambio por error.)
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
  'Impide autoascensos de rol y cambios de identidad; el dueño conserva la administración. Corregida en la migración 07: permite cambiar el propio nombre.';
