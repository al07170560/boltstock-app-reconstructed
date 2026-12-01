# 03. Diccionario de datos

**Esquema:** `public`
**Motor:** PostgreSQL 17
**Convenciones:**

- `uuid`: identificador generado con `gen_random_uuid()` salvo en `perfiles`, que usa el UUID de `auth.users`.
- `timestamptz`: fecha y hora con zona horaria.
- `date`: día operativo, sin hora.
- `numeric(p, s)`: dinero o cantidad decimal exacta. No se usa `float` para costos.
- `text`: cadena de longitud variable con `check` de longitud.
- “Nulo: no” significa `not null`.

La definición exacta está en `supabase/migrations/20261130120000_01_schema.sql` y `20261130120100_02_constraints_indexes.sql`.

---

## 1. `empresa`

Empresa única del MVP. La app mantiene una sola (`empresaPrincipal` en `AppContext.js`).

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `nombre` | text | no | — | 1 a 120 caracteres | Nombre comercial. |
| `sector` | text | no | `'Manufactura e Industria'` | 1 a 120 caracteres | Giro o sector. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Único:** índice `ux_empresa_unica` sobre `(true)` → máximo una fila.

---

## 2. `plantas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `empresa_id` | uuid | no | — | FK → `empresa.id`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE` | Empresa dueña. |
| `nombre` | text | no | — | 1 a 120 caracteres | Nombre o ubicación. |
| `codigo` | text | no | — | 1 a 40; único por empresa | Código visible (`PLT-01-NOG`). |
| `terminal` | text | no | — | 1 a 40; único por empresa | Terminal (`TERM-01-NOG`). |
| `activa` | boolean | no | `true` | — | Planta habilitada. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Únicos:** `plantas_empresa_codigo_key (empresa_id, codigo)`, `plantas_empresa_terminal_key (empresa_id, terminal)`.

**Regla:** entre 1 y 3 plantas por empresa (triggers, ver `04_integridad_referencial.md`).

---

## 3. `perfiles`

Identidad de aplicación enlazada 1:1 con Supabase Auth.

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | — | PK; FK → `auth.users.id`, `ON DELETE CASCADE`, `ON UPDATE CASCADE` | Mismo UUID de Auth. |
| `empresa_id` | uuid | no | — | FK → `empresa.id`, `ON DELETE RESTRICT` | Empresa del perfil. |
| `planta_id` | uuid | sí | — | FK → `plantas.id`, `ON DELETE SET NULL` | Planta asignada. |
| `rol` | text | no | `'worker'` | `owner` \| `manager` \| `worker` | Rol efectivo. |
| `nombre` | text | no | — | 1 a 120 caracteres | Nombre visible. |
| `nombre_usuario` | text | no | — | `^[a-z0-9][a-z0-9._-]{2,39}$`; único | Usuario corto visible. |
| `activo` | boolean | no | `true` | — | Si es `false`, RLS le quita acceso operativo. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**No guarda:** contraseña, PIN, hash ni token. Eso lo administra Supabase Auth.

**Regla:** el rol se asigna con scripts administrativos; un usuario no puede ascenderse solo (trigger `fn_proteger_perfil`).

---

## 4. `maquinas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `planta_id` | uuid | no | — | FK → `plantas.id`, `ON DELETE RESTRICT` | Planta donde está. |
| `tag` | text | no | — | 1 a 40; único | Etiqueta visible (`JUK-MO-6814`). |
| `nombre` | text | no | — | 1 a 160 caracteres | Nombre técnico. |
| `detalles` | text | sí | — | hasta 500 caracteres | Especificaciones. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Nota:** no tiene costo. El costo por hora detenida vive en `costos_maquinas`.

---

## 5. `piezas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `maquina_id` | uuid | no | — | FK → `maquinas.id`, `ON DELETE RESTRICT` | Máquina que la usa. |
| `sku` | text | no | — | 1 a 60; único | SKU operativo. |
| `nombre` | text | no | — | 1 a 160 caracteres | Nombre de la refacción. |
| `stock` | integer | no | `0` | `>= 0` | Existencias actuales. |
| `stock_minimo` | integer | no | `0` | `>= 0` | Umbral de alerta. |
| `unidad` | text | no | `'Piezas'` | 1 a 40 caracteres | Unidad de conteo. |
| `tamano` | text | sí | — | `pequena` \| `mediana` \| `grande` | Clasificación opcional. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Nota:** no tiene costo. El costo unitario vive en `costos_piezas`.

---

## 6. `costos_piezas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `pieza_id` | uuid | no | — | PK; FK → `piezas.id`, `ON DELETE CASCADE` | Pieza (1:1). |
| `costo_unitario` | numeric(12,2) | no | — | `>= 0` | Costo por unidad. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Ausencia de fila = costo no configurado.** No se inventan precios iniciales.

**Acceso:** solo `owner` y `manager` activos (RLS).

---

## 7. `costos_maquinas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `maquina_id` | uuid | no | — | PK; FK → `maquinas.id`, `ON DELETE CASCADE` | Máquina (1:1). |
| `costo_hora_detenida` | numeric(12,2) | no | — | `>= 0` | Costo por hora de paro. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Ausencia de fila = costo no configurado.**

**Acceso:** solo `owner` y `manager` activos (RLS).

---

## 8. `mermas`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `pieza_id` | uuid | no | — | FK → `piezas.id`, `ON DELETE RESTRICT` | Pieza afectada. |
| `categoria` | text | no | — | `rotas` \| `fueraDeMedida` \| `incompletas` | Tipo de merma. |
| `cantidad` | integer | no | — | `> 0` | Piezas perdidas. |
| `causa` | text | no | — | 1 a 500 caracteres | Motivo. |
| `fecha` | date | no | `current_date` | — | Día del registro. |
| `registrado_por` | uuid | no | — | FK → `perfiles.id`, `ON DELETE RESTRICT` | Autor. RLS exige que sea `auth.uid()`. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |

**No modifica el stock automáticamente.** La app registra la merma como historial; el ajuste de inventario es una acción separada.

---

## 9. `mantenimientos`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `maquina_id` | uuid | no | — | FK → `maquinas.id`, `ON DELETE RESTRICT` | Máquina intervenida. |
| `pieza_id` | uuid | sí | — | FK → `piezas.id`, `ON DELETE RESTRICT` | Pieza reemplazada. |
| `cantidad_reemplazada` | integer | no | `0` | `>= 0` | Unidades cambiadas. |
| `horas_detenidas` | numeric(8,2) | no | `0` | `>= 0` | Horas de paro. |
| `piezas_perdidas` | integer | no | `0` | `>= 0` | Unidades perdidas. |
| `causa` | text | no | — | 1 a 500 caracteres | Motivo. |
| `fecha` | timestamptz | no | `now()` | — | Momento del mantenimiento. |
| `registrado_por` | uuid | no | — | FK → `perfiles.id`, `ON DELETE RESTRICT` | Autor. RLS exige que sea `auth.uid()`. |
| `creado_en` | timestamptz | no | `now()` | — | Alta. |

**Reglas adicionales:**

- Si `cantidad_reemplazada > 0`, `pieza_id` no puede ser nulo.
- Si hay `pieza_id`, debe pertenecer a la misma `maquina_id` (trigger).

**No descuenta stock automáticamente.** La app lo hace como operación aparte; la transacción completa se integrará cuando se conecte Supabase.

---

## 10. `pedidos`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `planta_id` | uuid | no | — | FK → `plantas.id`, `ON DELETE RESTRICT` | Planta que recibe. |
| `codigo` | text | no | — | 1 a 40; único | Código visible (`BS-2026-098`). |
| `proveedor` | text | no | — | 1 a 160 caracteres | Proveedor. |
| `tamano` | text | sí | — | `pequena` \| `mediana` \| `grande` | Tamaño del pedido. |
| `estado` | text | no | `'En proceso'` | `En proceso` \| `Confirmado` \| `Cancelado` | Estado actual. |
| `fecha_creacion` | date | no | `current_date` | — | Alta. |
| `fecha_llegada` | date | no | — | — | Llegada estimada. |
| `fecha_recepcion` | date | sí | — | — | Se completa al confirmar. |
| `fecha_cancelacion` | date | sí | — | — | Se completa al cancelar. |
| `creado_en` | timestamptz | no | `now()` | — | Alta técnica. |
| `actualizado_en` | timestamptz | no | `now()` | Trigger | Última edición. |

**Reglas:** un pedido nace `En proceso`; solo puede pasar a `Confirmado` o `Cancelado`; un pedido cerrado no se reabre. Ver triggers en `04_integridad_referencial.md`.

---

## 11. `pedido_items`

| Columna | Tipo | Nulo | Default | Restricción | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | no | `gen_random_uuid()` | PK | Identificador. |
| `pedido_id` | uuid | no | — | FK → `pedidos.id`, `ON DELETE CASCADE` | Pedido. |
| `pieza_id` | uuid | sí | — | FK → `piezas.id`, `ON DELETE SET NULL` | Pieza actual (opcional). |
| `sku` | text | no | — | 1 a 60 caracteres | SKU al momento del pedido. |
| `nombre` | text | no | — | 1 a 160 caracteres | Nombre al momento del pedido. |
| `cantidad` | integer | no | — | `> 0` | Unidades pedidas. |

**Instantánea histórica:** `sku` y `nombre` se copian al crear la línea. Si la pieza cambia de nombre o se elimina, el pedido conserva lo que se pidió.

---

## 12. Datos iniciales (migración 05)

| Tabla | Filas | Origen |
| --- | --- | --- |
| `empresa` | 1 | `EMPRESA_INICIAL` |
| `plantas` | 3 | `PLANTAS_INICIALES` |
| `maquinas` | 3 | `MAQUINAS_INICIALES` (sin piezas anidadas) |
| `piezas` | 11 | `piezas` de cada máquina |
| `pedidos` | 3 | `PEDIDOS_INICIALES` |
| `pedido_items` | 5 | `items` de cada pedido |
| `costos_piezas` | 0 | No se inventan precios |
| `costos_maquinas` | 0 | No se inventan precios |
| `perfiles` | 0 | Requieren usuarios reales de Auth |
| `mermas` | 0 | Requieren usuario real |
| `mantenimientos` | 0 | Requieren usuario real |

Los UUID del catálogo son deterministas para que el script sea idempotente. Los datos que dependen de usuarios viven en `scripts/database/02_perfiles_y_datos_prueba.sql` y **no** se ejecutan con `db push`.

---

## 13. Diferencias de nombre respecto de la app

La app usa `camelCase` en JavaScript (`stockMinimo`, `maquinaId`, `registradoPor`). La base usa `snake_case` (`stock_minimo`, `maquina_id`, `registrado_por`), igual que el esquema SQLite existente. La traducción se hará en la capa de acceso a datos cuando se integre Supabase; hoy no se modifica la app.

| App (JS) | Base (SQL) |
| --- | --- |
| `stockMinimo` | `stock_minimo` |
| `maquinaId` | `maquina_id` |
| `piezaId` | `pieza_id` |
| `plantaId` | `planta_id` |
| `empresaId` | `empresa_id` |
| `registradoPor` | `registrado_por` |
| `fechaLlegada` | `fecha_llegada` |
| `fechaRecepcion` | `fecha_recepcion` |
| `nombreUsuario` | `nombre_usuario` |
| `horasDetenidas` | `horas_detenidas` |
| `cantidadReemplazada` | `cantidad_reemplazada` |
| `piezasPerdidas` | `piezas_perdidas` |
| `costoUnitario` | `costo_unitario` |
| `costoHoraDetenida` | `costo_hora_detenida` |
