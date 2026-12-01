-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 05: datos iniciales del catálogo
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- Contiene SOLO datos necesarios para que la app tenga catálogo al iniciar:
-- empresa, 3 plantas, 3 máquinas, 11 piezas y 3 pedidos con sus líneas.
-- Se respetan los datos de `src/data/initialData.js`.
--
-- NO contiene mermas ni mantenimientos: su columna `registrado_por` exige un
-- usuario real de auth.users. Esos registros de prueba viven en
-- `scripts/database/02_perfiles_y_datos_prueba.sql` y se ejecutan a mano.
--
-- NO contiene costos: en el MVP las tarifas empiezan sin configurar y no se
-- inventan precios. La ausencia de fila en costos_* significa "no configurado".
--
-- Los UUID son deterministas para que el script sea idempotente.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Empresa
-- ----------------------------------------------------------------------------
insert into public.empresa (id, nombre, sector)
values (
  '11111111-1111-4111-8111-111111111111',
  'Confecciones del Norte S.A.',
  'Manufactura e Industria'
)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Plantas
-- ----------------------------------------------------------------------------
insert into public.plantas (id, empresa_id, nombre, codigo, terminal, activa)
values
  ('22222222-2222-4222-8222-222222222201',
   '11111111-1111-4111-8111-111111111111',
   'Planta Industrial Norte (Nogales)', 'PLT-01-NOG', 'TERM-01-NOG', true),
  ('22222222-2222-4222-8222-222222222202',
   '11111111-1111-4111-8111-111111111111',
   'Planta Bajío (Querétaro)', 'PLT-02-QRO', 'TERM-02-QRO', true),
  ('22222222-2222-4222-8222-222222222203',
   '11111111-1111-4111-8111-111111111111',
   'Parque Industrial Tecnológico', 'PLT-03-TEC', 'TERM-03-TEC', true)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Máquinas
-- ----------------------------------------------------------------------------
insert into public.maquinas (id, planta_id, tag, nombre, detalles)
values
  ('33333333-3333-4333-8333-333333333301',
   '22222222-2222-4222-8222-222222222201',
   'JUK-MO-6814', 'Overlock Industrial Juki MO-6800',
   '7,000 ppm | 4 Hilos | 1,840 h operación'),
  ('33333333-3333-4333-8333-333333333302',
   '22222222-2222-4222-8222-222222222201',
   'CNC-LSR-KUR', 'Cortadora Láser de Tela CNC Kuris',
   '150 W | 1600x1000 mm | 2,190 h operación'),
  ('33333333-3333-4333-8333-333333333303',
   '22222222-2222-4222-8222-222222222201',
   'CNC-FRES-HAAS', 'Centro de Maquinado Vertical VF-2',
   '10,000 RPM | 3 Ejes | 3,410 h operación')
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Piezas (11)
-- ----------------------------------------------------------------------------
insert into public.piezas (
  id, maquina_id, sku, nombre, stock, stock_minimo, unidad, tamano
)
values
  ('44444444-4444-4444-8444-444444444401',
   '33333333-3333-4333-8333-333333333301',
   'SKU-7742', 'Cuchilla Superior e Inferior', 12, 8, 'Juegos', null),
  ('44444444-4444-4444-8444-444444444402',
   '33333333-3333-4333-8333-333333333301',
   'SKU-7743', 'Loopers de Hilo (Izq / Der)', 4, 6, 'Pares', null),
  ('44444444-4444-4444-8444-444444444403',
   '33333333-3333-4333-8333-333333333301',
   'SKU-7744', 'Agujas B-27 #14 (Paquete 10u)', 35, 15, 'Paquetes', null),
  ('44444444-4444-4444-8444-444444444404',
   '33333333-3333-4333-8333-333333333301',
   'SKU-7745', 'Placa de Aguja 4 Hilos', 3, 5, 'Piezas', null),
  ('44444444-4444-4444-8444-444444444405',
   '33333333-3333-4333-8333-333333333302',
   'SKU-801', 'Lente Focalizador Co2 (50.8mm)', 2, 4, 'Piezas', null),
  ('44444444-4444-4444-8444-444444444406',
   '33333333-3333-4333-8333-333333333302',
   'SKU-802', 'Espejo Reflector de Molibdeno', 6, 5, 'Piezas', null),
  ('44444444-4444-4444-8444-444444444407',
   '33333333-3333-4333-8333-333333333302',
   'SKU-803', 'Correa Dentada Eje X', 2, 3, 'Tramos', null),
  ('44444444-4444-4444-8444-444444444408',
   '33333333-3333-4333-8333-333333333302',
   'SKU-804', 'Boquilla de Asistencia de Aire', 8, 4, 'Piezas', null),
  ('44444444-4444-4444-8444-444444444409',
   '33333333-3333-4333-8333-333333333303',
   'SKU-910', 'Inserto de Carburo APMT1135', 45, 20, 'Cajas', null),
  ('44444444-4444-4444-8444-444444444410',
   '33333333-3333-4333-8333-333333333303',
   'SKU-911', 'Boquilla Portaherramientas ER32', 5, 8, 'Piezas', null),
  ('44444444-4444-4444-8444-444444444411',
   '33333333-3333-4333-8333-333333333303',
   'SKU-912', 'Sensor de Altura de Herramienta', 1, 2, 'Sensores', null)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Pedidos (estados iniciales: 2 en proceso, 1 confirmado)
-- ----------------------------------------------------------------------------
insert into public.pedidos (
  id, planta_id, codigo, proveedor, tamano, estado,
  fecha_creacion, fecha_llegada, fecha_recepcion, fecha_cancelacion
)
values
  ('55555555-5555-4555-8555-555555555501',
   '22222222-2222-4222-8222-222222222201',
   'BS-2026-098', 'Juki Industrial Spares Co.', null, 'En proceso',
   '2026-11-14', '2026-11-29', null, null),
  ('55555555-5555-4555-8555-555555555502',
   '22222222-2222-4222-8222-222222222201',
   'BS-2026-104', 'Optics & Laser Components Ltd.', null, 'En proceso',
   '2026-11-15', '2026-11-30', null, null),
  ('55555555-5555-4555-8555-555555555503',
   '22222222-2222-4222-8222-222222222201',
   'BS-2026-089', 'CNC Tooling Precision', null, 'Confirmado',
   '2026-11-08', '2026-11-12', '2026-11-12', null)
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Líneas de pedido
-- ----------------------------------------------------------------------------
insert into public.pedido_items (id, pedido_id, pieza_id, sku, nombre, cantidad)
values
  ('66666666-6666-4666-8666-666666666601',
   '55555555-5555-4555-8555-555555555501',
   '44444444-4444-4444-8444-444444444401',
   'SKU-7742', 'Cuchilla Superior e Inferior Overlock', 12),
  ('66666666-6666-4666-8666-666666666602',
   '55555555-5555-4555-8555-555555555501',
   '44444444-4444-4444-8444-444444444402',
   'SKU-7743', 'Loopers de Hilo (Izq / Der)', 10),
  ('66666666-6666-4666-8666-666666666603',
   '55555555-5555-4555-8555-555555555502',
   '44444444-4444-4444-8444-444444444405',
   'SKU-801', 'Lente Focalizador Co2 (50.8mm)', 5),
  ('66666666-6666-4666-8666-666666666604',
   '55555555-5555-4555-8555-555555555502',
   '44444444-4444-4444-8444-444444444407',
   'SKU-803', 'Correa Dentada Eje X', 6),
  ('66666666-6666-4666-8666-666666666605',
   '55555555-5555-4555-8555-555555555503',
   '44444444-4444-4444-8444-444444444409',
   'SKU-910', 'Inserto de Carburo APMT1135', 50)
on conflict do nothing;
