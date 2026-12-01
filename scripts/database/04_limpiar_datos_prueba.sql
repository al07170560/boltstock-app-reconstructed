-- ============================================================================
-- BoltStock Industrial - Limpieza de datos ficticios de prueba
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
--
-- ¡NO ES UNA MIGRACIÓN! Elimina SOLO los registros creados por
-- scripts/database/02_perfiles_y_datos_prueba.sql.
--
-- No borra el catálogo inicial (empresa, plantas, máquinas, piezas ni pedidos
-- de la migración 05) ni los costos que hayas configurado manualmente.
--
-- Las identidades de auth.users NO se pueden borrar con SQL ordinario.
-- Después de este script, elimina las 4 cuentas demo desde el panel de Auth
-- o con la Admin API, usando una llave service_role fuera de la app.
-- ============================================================================

begin;

-- 1. Historial que bloquea el borrado de perfiles (RESTRICT)
delete from public.mermas
 where id in (
   'a1000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000002',
   'a1000000-0000-4000-8000-000000000003',
   'a1000000-0000-4000-8000-000000000004',
   'a1000000-0000-4000-8000-000000000005'
 );

delete from public.mantenimientos
 where id in (
   'b1000000-0000-4000-8000-000000000001',
   'b1000000-0000-4000-8000-000000000002'
 );

-- 2. Pedido cancelado de prueba (sus líneas se eliminan en cascada)
delete from public.pedidos
 where id = '55555555-5555-4555-8555-555555555504';

-- 3. Perfiles demo (las identidades de Auth se eliminan aparte)
delete from public.perfiles
 where nombre_usuario in (
   'dueno.demo', 'gerente.demo', 'trabajador.demo', 'trabajador2.demo'
 );

commit;

-- Verificación: estos conteos deben ser 0.
select 'mermas_demo' as conjunto, count(*) as filas
  from public.mermas
 where id::text like 'a1000000-%'
union all
select 'mantenimientos_demo', count(*) from public.mantenimientos
 where id::text like 'b1000000-%'
union all
select 'pedido_demo', count(*) from public.pedidos
 where id = '55555555-5555-4555-8555-555555555504'
union all
select 'perfiles_demo', count(*) from public.perfiles
 where nombre_usuario in ('dueno.demo', 'gerente.demo', 'trabajador.demo', 'trabajador2.demo');
