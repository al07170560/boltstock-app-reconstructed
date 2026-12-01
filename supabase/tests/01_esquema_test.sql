-- ============================================================================
-- BoltStock Industrial - Prueba 01: estructura del esquema
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- Ejecutar SOLO después de aplicar las migraciones 01 a 05, en un entorno local
-- o de pruebas. Este script no modifica datos.
--
-- Uso sugerido (cuando exista una instancia local):
--   npx supabase db reset          # aplica migraciones (requiere aprobación)
--   psql "$DATABASE_URL" -f supabase/tests/01_esquema_test.sql
-- También se puede pegar completo en el SQL Editor del panel de Supabase.
-- ============================================================================

-- Prueba 01: estructura, RLS, restricciones e índices

do $$
declare
  tablas_esperadas text[] := array[
    'empresa', 'plantas', 'perfiles', 'maquinas', 'piezas',
    'costos_piezas', 'costos_maquinas', 'mermas', 'mantenimientos',
    'pedidos', 'pedido_items'
  ];
  tabla text;
  n integer;
begin
  foreach tabla in array tablas_esperadas loop
    if to_regclass('public.' || tabla) is null then
      raise exception 'FALLO: falta la tabla public.%', tabla;
    end if;
  end loop;

  if to_regclass('public.app_state') is not null then
    raise exception 'FALLO: app_state es una tabla de SQLite y no debe existir en PostgreSQL';
  end if;

  -- RLS habilitado en todas las tablas de la aplicación
  foreach tabla in array tablas_esperadas loop
    if not exists (
      select 1
        from pg_class c
        join pg_namespace ns on ns.oid = c.relnamespace
       where ns.nspname = 'public'
         and c.relname = tabla
         and c.relrowsecurity
    ) then
      raise exception 'FALLO: RLS no está habilitado en public.%', tabla;
    end if;

    select count(*) into n
      from pg_policies
     where schemaname = 'public' and tablename = tabla;
    if n = 0 then
      raise exception 'FALLO: public.% no tiene políticas RLS', tabla;
    end if;
  end loop;

  -- Restricciones únicas principales
  foreach tabla in array array[
    'ux_empresa_unica',
    'plantas_empresa_codigo_key',
    'plantas_empresa_terminal_key',
    'maquinas_tag_key',
    'piezas_sku_key',
    'perfiles_nombre_usuario_key',
    'ux_perfiles_un_dueno',
    'pedidos_codigo_key'
  ] loop
    if not exists (
      select 1 from pg_class c
      join pg_namespace ns on ns.oid = c.relnamespace
      where ns.nspname = 'public' and c.relname = tabla
    ) then
      raise exception 'FALLO: falta el índice/restricción %', tabla;
    end if;
  end loop;

  -- Índices de consultas frecuentes
  foreach tabla in array array[
    'idx_mermas_fecha',
    'idx_mantenimientos_maquina_fecha',
    'idx_pedidos_planta_estado',
    'idx_pedido_items_pedido'
  ] loop
    if not exists (
      select 1 from pg_indexes
       where schemaname = 'public' and indexname = tabla
    ) then
      raise exception 'FALLO: falta el índice %', tabla;
    end if;
  end loop;

  -- Triggers de integridad
  foreach tabla in array array[
    'trg_perfiles_proteger',
    'trg_pedidos_transicion',
    'trg_piezas_catalogo',
    'trg_plantas_limite',
    'trg_plantas_minimo',
    'trg_mantenimientos_pieza'
  ] loop
    if not exists (
      select 1 from pg_trigger
       where tgname = tabla and not tgisinternal
    ) then
      raise exception 'FALLO: falta el trigger %', tabla;
    end if;
  end loop;

  -- perfiles debe apuntar a auth.users
  if not exists (
    select 1
      from pg_constraint co
      join pg_class c on c.oid = co.conrelid
      join pg_namespace ns on ns.oid = c.relnamespace
      join pg_class rc on rc.oid = co.confrelid
      join pg_namespace rns on rns.oid = rc.relnamespace
     where ns.nspname = 'public'
       and c.relname = 'perfiles'
       and co.contype = 'f'
       and rns.nspname = 'auth'
       and rc.relname = 'users'
  ) then
    raise exception 'FALLO: perfiles.id no referencia auth.users';
  end if;

  -- Catálogo inicial
  select count(*) into n from public.empresa;
  if n <> 1 then raise exception 'FALLO: se esperaba 1 empresa y hay %', n; end if;

  select count(*) into n from public.plantas;
  if n <> 3 then raise exception 'FALLO: se esperaban 3 plantas y hay %', n; end if;

  select count(*) into n from public.maquinas;
  if n <> 3 then raise exception 'FALLO: se esperaban 3 máquinas y hay %', n; end if;

  select count(*) into n from public.piezas;
  if n <> 11 then raise exception 'FALLO: se esperaban 11 piezas y hay %', n; end if;

  select count(*) into n from public.pedidos;
  if n <> 3 then raise exception 'FALLO: se esperaban 3 pedidos y hay %', n; end if;

  select count(*) into n from public.pedido_items;
  if n <> 5 then raise exception 'FALLO: se esperaban 5 líneas de pedido y hay %', n; end if;

  select count(*) into n from public.costos_piezas;
  if n <> 0 then raise exception 'FALLO: no deben existir costos inventados (%)', n; end if;

  select count(*) into n from public.costos_maquinas;
  if n <> 0 then raise exception 'FALLO: no deben existir costos de máquina inventados (%)', n; end if;

  select count(*) into n from public.mermas;
  if n <> 0 then raise exception 'FALLO: las mermas de prueba no pertenecen a esta migración (%)', n; end if;

  raise notice 'OK: estructura, RLS, restricciones, índices y catálogo inicial verificados.';
end;
$$;
