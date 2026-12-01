-- ============================================================================
-- BoltStock Industrial - Verificación previa (solo lectura)
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- Este script NO modifica datos. Sirve para comprobar el estado del proyecto
-- antes de aplicar migraciones o antes de solicitar la aprobación.
--
-- Ejecutar en el editor SQL del proyecto remoto SOLO si el profesor autoriza
-- esa consulta, o localmente con psql. No requiere Docker para las consultas.
-- ============================================================================

-- 1. Entorno
select current_database() as base_de_datos,
       current_user      as usuario_actual,
       version()         as version_postgresql;

-- 2. ¿Ya existen tablas de la aplicación? Si aparecen, DETENTE y avisa.
select schemaname, tablename
  from pg_tables
 where schemaname = 'public'
   and tablename in (
     'empresa', 'plantas', 'perfiles', 'maquinas', 'piezas',
     'costos_piezas', 'costos_maquinas', 'mermas', 'mantenimientos',
     'pedidos', 'pedido_items'
   )
 order by tablename;

-- 3. Historial de migraciones (si la tabla existe)
select case
         when to_regclass('supabase_migrations.schema_migrations') is null
           then 'Sin historial de migraciones (proyecto nuevo)'
         else 'Historial presente: revisar la siguiente consulta'
       end as estado_historial;

do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    raise notice 'Consulta manual: select version, name from supabase_migrations.schema_migrations order by version;';
  end if;
end;
$$;

-- 4. RLS por tabla (si las tablas existen)
select c.relname as tabla,
       c.relrowsecurity as rls_habilitado,
       count(p.polname) as cantidad_politicas
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_policy p on p.polrelid = c.oid
 where n.nspname = 'public'
   and c.relkind = 'r'
   and c.relname in (
     'empresa', 'plantas', 'perfiles', 'maquinas', 'piezas',
     'costos_piezas', 'costos_maquinas', 'mermas', 'mantenimientos',
     'pedidos', 'pedido_items'
   )
 group by c.relname, c.relrowsecurity
 order by c.relname;

-- 5. Identidades de Auth (solo conteo, sin emails)
select count(*) as usuarios_auth
  from auth.users;

-- 6. Perfiles de aplicación (solo conteo y roles, sin datos personales)
do $$
declare
  resultado text;
begin
  if to_regclass('public.perfiles') is null then
    raise notice 'La tabla public.perfiles no existe todavía (proyecto nuevo).';
  else
    execute $consulta$
      select string_agg(rol || ': ' || cantidad, ', ' order by rol)
        from (
          select rol, count(*)::text as cantidad
            from public.perfiles
           group by rol
        ) t
    $consulta$ into resultado;

    raise notice 'Perfiles por rol: %', coalesce(resultado, 'sin perfiles');
  end if;
end;
$$;

-- 7. Recordatorio
select 'Si las tablas ya existen, NO ejecutes migraciones: informa al profesor.' as recordatorio;
