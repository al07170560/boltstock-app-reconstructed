# Base de datos SQLite

## Estado y uso previsto

`schema.sql` define el esquema SQLite usado por la aplicación: **9 tablas de dominio** para empresa, plantas, usuarios, máquinas, piezas, mermas, mantenimientos y pedidos, más `app_state`, una tabla interna que conserva los valores JSON de la interfaz durante esta transición. `src/services/database.js` crea la base persistente `boltstock-recovered-apk-v1.db`, sincroniza `app_state` con las tablas relacionales en transacciones y habilita claves foráneas e índices.

Al primer inicio, las claves de negocio existentes en AsyncStorage se validan y copian a SQLite. La app confirma los valores JSON y el número de filas relacionadas antes de marcar la migración como completa y retirar las claves antiguas. Si hay un error, la transacción se revierte, se conserva AsyncStorage y la app bloquea el acceso con un mensaje de reintento; no continúa silenciosamente con datos iniciales.

En pedidos históricos, si falta `fechaLlegada` (o su alias `fecha_llegada`), la proyección usa la fecha de creación disponible (`fecha`, `fechaCreacion` o `fecha_creacion`) como fecha de llegada para satisfacer el esquema sin descartar el pedido ni sus artículos. No se inventa una fecha predeterminada. Si tampoco existe una fecha de creación válida, la migración falla y conserva los datos de AsyncStorage para reintentar o corregirlos.

Las credenciales antiguas no se copian: después de verificar la migración de datos operativos, se retiran para conservar el comportamiento previo que exige crear nuevamente la cuenta del dueño. Las credenciales nuevas se guardan como hashes con sal en `usuarios.credencial_hash`; la clave pepper se guarda en Expo SecureStore. No se guarda contraseña ni PIN en texto plano en SQLite/AsyncStorage. Este acceso local sigue siendo prototipo, no autenticación de producción.

## Tablas y relaciones

La base contiene **10 tablas**: 9 de dominio y la tabla interna `app_state`.

| Tabla | Propósito y relación principal |
| --- | --- |
| `empresa` | Datos de la empresa. Una empresa puede tener varias plantas. |
| `plantas` | Pertenece a `empresa`; agrupa usuarios, máquinas y pedidos. |
| `usuarios` | Usuarios y rol; puede pertenecer a una planta. |
| `maquinas` | Pertenece a una planta; tiene piezas y registros de mantenimiento. |
| `piezas` | Pertenece a una máquina; puede aparecer en mermas, mantenimientos y artículos de pedido. |
| `mermas` | Registra cantidades y causas asociadas a una pieza. |
| `mantenimientos` | Registra intervenciones de una máquina y, opcionalmente, una pieza. |
| `pedidos` | Pertenece a una planta y contiene artículos. |
| `pedido_items` | Artículos de un pedido; puede referenciar una pieza. |
| `app_state` | Compatibilidad temporal para conservar datos de pantalla en JSON; se actualiza en la misma transacción que las tablas de dominio. |

Conteo comprobable en SQLite:

```sql
SELECT COUNT(*) AS cantidad_tablas
FROM sqlite_master
WHERE type = 'table'
  AND name NOT LIKE 'sqlite_%';
```

El resultado esperado al ejecutar `schema.sql` es `10` (incluye `app_state`).

## INSERT, UPDATE y DELETE

Los siguientes cambios de inventario se ejecutan sobre una base que ya tiene una máquina con `id = 'maq-001'`. `INSERT` agrega una pieza nueva:

```sql
INSERT INTO piezas (
  id, maquina_id, sku, nombre, stock, stock_minimo, unidad
) VALUES (
  'pieza-001', 'maq-001', 'REF-001', 'Filtro industrial', 12, 3, 'Piezas'
);
```

`UPDATE` modifica el stock de esa pieza. La condición `WHERE` limita el cambio al registro indicado:

```sql
UPDATE piezas
SET stock = 10
WHERE id = 'pieza-001';
```

`DELETE` elimina ese registro específico. Las claves foráneas determinan qué ocurre con sus registros relacionados según el esquema:

```sql
DELETE FROM piezas
WHERE id = 'pieza-001';
```

En la aplicación, los valores variables deben enviarse como parámetros enlazados de SQLite, no concatenarse dentro de la consulta SQL.

## Transacciones: COMMIT y ROLLBACK

Una transacción agrupa operaciones que deben tratarse como una unidad. Por ejemplo, al registrar la recepción de un pedido, se puede actualizar el estado del pedido y sumar al inventario las cantidades recibidas en una sola transacción:

```sql
BEGIN;

UPDATE pedidos
SET estado = 'Confirmado',
    fecha_recepcion = date('now')
WHERE id = 'pedido-001';

UPDATE piezas
SET stock = stock + 5
WHERE id = 'pieza-001';

COMMIT;
```

El SQL `COMMIT` confirma y guarda los cambios pendientes de una transacción de base de datos; **no es lo mismo que hacer un commit de Git o GitHub**, que registra cambios en el historial del código. Si todas las operaciones terminan correctamente, se confirma; en caso de error, se puede usar `ROLLBACK` en lugar de `COMMIT` para deshacerlas. `ROLLBACK` solo revierte cambios de una transacción que todavía no se haya confirmado.

Ejemplo aislado: la inserción se revierte, por lo que no deja un pedido de prueba en la base:

```sql
BEGIN;

INSERT INTO pedidos (
  id, planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada
) VALUES (
  'pedido-prueba', 'planta-001', 'PRUEBA-001', 'Proveedor de prueba',
  'En proceso', date('now'), date('now')
);

ROLLBACK;
```

Para ejecutar los ejemplos de CRUD, transacciones y JOIN sin conservar sus registros de muestra, ejecuta `examples.sql` contra una base creada desde `schema.sql`.

## JOIN

`JOIN` combina filas relacionadas usando sus claves. Esta consulta muestra cada pieza junto con la máquina a la que pertenece:

```sql
SELECT p.sku, p.nombre AS pieza, p.stock, m.tag AS maquina
FROM piezas AS p
JOIN maquinas AS m ON m.id = p.maquina_id
ORDER BY m.tag, p.sku;
```

También se puede consultar el contenido de pedidos relacionando `pedidos` con `pedido_items`:

```sql
SELECT pe.codigo, pe.proveedor, pi.sku, pi.nombre, pi.cantidad
FROM pedidos AS pe
JOIN pedido_items AS pi ON pi.pedido_id = pe.id
ORDER BY pe.codigo, pi.sku;
```

## Ejecutar y verificar

Desde la carpeta `recovered-apk`, con Python 3 instalado:

```powershell
python src\database\verify_database.py
```

La verificación usa una base en memoria y una base temporal en disco. Comprueba el esquema SQL y el esquema que carga la app, el conteo de tablas, ejecución reversible de ejemplos, persistencia al reabrir, idempotencia y rollback. No escribe una base de datos de prueba en el proyecto.
