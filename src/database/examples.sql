-- Ejemplos reproducibles: todas las filas de muestra se revierten al final.
PRAGMA foreign_keys = ON;
SAVEPOINT ejemplos_database;

INSERT INTO empresa (id, nombre, sector)
VALUES ('demo-empresa', 'Empresa de demostracion', 'Manufactura');

INSERT INTO plantas (id, empresa_id, nombre, codigo, terminal)
VALUES ('demo-planta', 'demo-empresa', 'Planta de demostracion', 'DEMO-PL', 'DEMO-TERM');

INSERT INTO maquinas (id, planta_id, tag, nombre)
VALUES ('demo-maquina', 'demo-planta', 'DEMO-MAQ', 'Maquina de demostracion');

INSERT INTO piezas (
  id, maquina_id, sku, nombre, stock, stock_minimo
) VALUES
  ('demo-pieza', 'demo-maquina', 'DEMO-SKU', 'Filtro de demostracion', 4, 1),
  ('demo-pieza-borrar', 'demo-maquina', 'DEMO-DEL', 'Pieza temporal', 1, 0);

INSERT INTO pedidos (
  id, planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada
) VALUES (
  'demo-pedido', 'demo-planta', 'DEMO-PED', 'Proveedor de demostracion',
  'En proceso', date('now'), date('now')
);

INSERT INTO pedido_items (
  id, pedido_id, pieza_id, sku, nombre, cantidad
) VALUES (
  'demo-item', 'demo-pedido', 'demo-pieza', 'DEMO-SKU',
  'Filtro de demostracion', 2
);

-- UPDATE: ajustar el inventario de la pieza de muestra.
UPDATE piezas
SET stock = stock - 1
WHERE id = 'demo-pieza';

-- DELETE: eliminar solamente la pieza temporal.
DELETE FROM piezas
WHERE id = 'demo-pieza-borrar';

-- JOIN: relacionar cada pieza con su máquina.
SELECT p.sku, p.nombre AS pieza, p.stock, m.tag AS maquina
FROM piezas AS p
JOIN maquinas AS m ON m.id = p.maquina_id
WHERE m.id = 'demo-maquina'
ORDER BY p.sku;

-- JOIN: mostrar los artículos del pedido de muestra.
SELECT pe.codigo, pi.sku, pi.nombre, pi.cantidad
FROM pedidos AS pe
JOIN pedido_items AS pi ON pi.pedido_id = pe.id
WHERE pe.id = 'demo-pedido';

-- ROLLBACK revierte INSERT, UPDATE y DELETE aún no confirmados.
ROLLBACK TO ejemplos_database;
RELEASE ejemplos_database;
