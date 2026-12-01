-- ============================================================================
-- BoltStock Industrial - Perfiles y datos ficticios de prueba
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
--
-- ¡NO ES UNA MIGRACIÓN! No se ejecuta con `supabase db push`.
-- Ejecutar a mano, como administrador (editor SQL de Supabase o psql), SOLO
-- en un proyecto de pruebas después de:
--   1. Aplicar las migraciones 01 a 05.
--   2. Crear las identidades con scripts/database/01_crear_usuarios_prueba.mjs.
--
-- Crea:
--   * 4 perfiles enlazados a auth.users por email (sin inventar UUID).
--   * 5 mermas representativas de las 3 categorías.
--   * 2 mantenimientos de ejemplo.
--   * 1 pedido cancelado para cubrir los 3 estados del MVP.
--
-- No guarda contraseñas ni PIN: esos datos los administra Supabase Auth.
-- Los UUID de datos son deterministas para poder limpiar con
-- scripts/database/04_limpiar_datos_prueba.sql.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Perfiles (el id se toma de auth.users)
-- ----------------------------------------------------------------------------
with datos (email, rol, nombre, nombre_usuario, planta_codigo) as (
  values
    ('dueno.demo@example.test',       'owner',   'Dueña Demo',          'dueno.demo',       'PLT-01-NOG'),
    ('gerente.demo@example.test',     'manager', 'Gerente Demo',        'gerente.demo',     'PLT-01-NOG'),
    ('trabajador.demo@example.test',  'worker',  'Trabajador Demo',     'trabajador.demo',  'PLT-01-NOG'),
    ('trabajador2.demo@example.test', 'worker',  'Trabajador Dos Demo', 'trabajador2.demo', 'PLT-02-QRO')
)
insert into public.perfiles (id, empresa_id, planta_id, rol, nombre, nombre_usuario, activo)
select u.id,
       e.id,
       p.id,
       d.rol,
       d.nombre,
       d.nombre_usuario,
       true
  from datos d
  join auth.users u on lower(u.email) = d.email
 cross join (select id from public.empresa order by creado_en limit 1) e
  left join public.plantas p
    on p.codigo = d.planta_codigo
   and p.empresa_id = e.id
on conflict (id) do update
  set rol = excluded.rol,
      nombre = excluded.nombre,
      nombre_usuario = excluded.nombre_usuario,
      planta_id = excluded.planta_id,
      activo = true;

do $$
declare
  n integer;
begin
  select count(*) into n
    from public.perfiles
   where nombre_usuario in ('dueno.demo', 'gerente.demo', 'trabajador.demo', 'trabajador2.demo');

  if n <> 4 then
    raise exception
      'Se esperaban 4 perfiles de prueba y se crearon %. Verifica que las 4 identidades existan en auth.users.',
      n;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Mermas de ejemplo (autor: trabajador.demo)
-- ----------------------------------------------------------------------------
insert into public.mermas (
  id, pieza_id, categoria, cantidad, causa, fecha, registrado_por
)
select d.id, p.id, d.categoria, d.cantidad, d.causa, d.fecha, per.id
  from (values
    ('a1000000-0000-4000-8000-000000000001'::uuid, 'SKU-7742', 'rotas',         4, 'Impacto con perno guía',             '2026-11-12'::date, 'trabajador.demo'),
    ('a1000000-0000-4000-8000-000000000002'::uuid, 'SKU-802',  'rotas',         3, 'Fisura por choque térmico',          '2026-11-14'::date, 'trabajador.demo'),
    ('a1000000-0000-4000-8000-000000000003'::uuid, 'SKU-7744', 'fueraDeMedida', 4, 'Calibre fuera de norma (desviación)', '2026-11-13'::date, 'trabajador.demo'),
    ('a1000000-0000-4000-8000-000000000004'::uuid, 'SKU-803',  'incompletas',   2, 'Faltó kit de tornillería',           '2026-11-10'::date, 'trabajador.demo'),
    ('a1000000-0000-4000-8000-000000000005'::uuid, 'SKU-7743', 'incompletas',   4, 'Caja recibida con conteo incompleto', '2026-11-11'::date, 'trabajador.demo')
  ) as d (id, sku, categoria, cantidad, causa, fecha, usuario)
  join public.piezas p on p.sku = d.sku
  join public.perfiles per on per.nombre_usuario = d.usuario
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. Mantenimientos de ejemplo (uno por trabajador y otro por gerente)
-- ----------------------------------------------------------------------------
insert into public.mantenimientos (
  id, maquina_id, pieza_id, cantidad_reemplazada, horas_detenidas,
  piezas_perdidas, causa, fecha, registrado_por
)
select d.id, m.id, p.id, d.cantidad, d.horas, d.perdidas, d.causa, d.fecha, per.id
  from (values
    ('b1000000-0000-4000-8000-000000000001'::uuid, 'JUK-MO-6814', 'SKU-7742',
     1, 2.5, 0, 'Reemplazo de cuchilla por desgaste',
     '2026-11-20 09:30:00-07'::timestamptz, 'trabajador.demo'),
    ('b1000000-0000-4000-8000-000000000002'::uuid, 'CNC-LSR-KUR', 'SKU-801',
     1, 4.0, 0, 'Cambio de lente focalizador',
     '2026-11-21 14:15:00-07'::timestamptz, 'gerente.demo')
  ) as d (id, tag, sku, cantidad, horas, perdidas, causa, fecha, usuario)
  join public.maquinas m on m.tag = d.tag
  join public.piezas p on p.sku = d.sku and p.maquina_id = m.id
  join public.perfiles per on per.nombre_usuario = d.usuario
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 4. Pedido cancelado (cubre el tercer estado del MVP)
-- ----------------------------------------------------------------------------
insert into public.pedidos (
  id, planta_id, codigo, proveedor, tamano, estado,
  fecha_creacion, fecha_llegada, fecha_recepcion, fecha_cancelacion
)
select '55555555-5555-4555-8555-555555555504'::uuid,
       p.id,
       'BS-2026-075',
       'Proveedor Demo',
       null,
       'Cancelado',
       '2026-11-01'::date,
       '2026-11-05'::date,
       null,
       '2026-11-03'::date
  from public.plantas p
 where p.codigo = 'PLT-01-NOG'
on conflict do nothing;

insert into public.pedido_items (id, pedido_id, pieza_id, sku, nombre, cantidad)
select '66666666-6666-4666-8666-666666666606'::uuid,
       '55555555-5555-4555-8555-555555555504'::uuid,
       p.id,
       p.sku,
       p.nombre,
       2
  from public.piezas p
 where p.sku = 'SKU-7744'
on conflict do nothing;

commit;

-- ----------------------------------------------------------------------------
-- Verificación rápida (solo lectura)
-- ----------------------------------------------------------------------------
select 'perfiles' as entidad, count(*) as filas
  from public.perfiles
 where nombre_usuario in ('dueno.demo', 'gerente.demo', 'trabajador.demo', 'trabajador2.demo')
union all
select 'mermas', count(*) from public.mermas
 where id::text like 'a1000000-%'
union all
select 'mantenimientos', count(*) from public.mantenimientos
 where id::text like 'b1000000-%'
union all
select 'pedidos_cancelados', count(*) from public.pedidos
 where id = '55555555-5555-4555-8555-555555555504';
