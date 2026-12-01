# 04. Integridad referencial y reglas de negocio en la base

Este documento explica **qué garantiza PostgreSQL por sí solo** y **qué se refuerza con triggers**, para que las reglas no dependan únicamente de la interfaz.

Archivos que implementan estas reglas:

- `supabase/migrations/20261130120000_01_schema.sql`
- `supabase/migrations/20261130120100_02_constraints_indexes.sql`
- `supabase/migrations/20261130120200_03_auth_profiles.sql`

---

## 1. Claves foráneas y acciones de borrado

| Tabla hija | Columna | Tabla padre | Al borrar el padre | Al actualizar el padre |
| --- | --- | --- | --- | --- |
| `plantas` | `empresa_id` | `empresa` | `RESTRICT` | `CASCADE` |
| `perfiles` | `id` | `auth.users` | `CASCADE` | `CASCADE` |
| `perfiles` | `empresa_id` | `empresa` | `RESTRICT` | `CASCADE` |
| `perfiles` | `planta_id` | `plantas` | `SET NULL` | `CASCADE` |
| `maquinas` | `planta_id` | `plantas` | `RESTRICT` | `CASCADE` |
| `piezas` | `maquina_id` | `maquinas` | `RESTRICT` | `CASCADE` |
| `costos_piezas` | `pieza_id` | `piezas` | `CASCADE` | `CASCADE` |
| `costos_maquinas` | `maquina_id` | `maquinas` | `CASCADE` | `CASCADE` |
| `mermas` | `pieza_id` | `piezas` | `RESTRICT` | `CASCADE` |
| `mermas` | `registrado_por` | `perfiles` | `RESTRICT` | `CASCADE` |
| `mantenimientos` | `maquina_id` | `maquinas` | `RESTRICT` | `CASCADE` |
| `mantenimientos` | `pieza_id` | `piezas` | `RESTRICT` | `CASCADE` |
| `mantenimientos` | `registrado_por` | `perfiles` | `RESTRICT` | `CASCADE` |
| `pedidos` | `planta_id` | `plantas` | `RESTRICT` | `CASCADE` |
| `pedido_items` | `pedido_id` | `pedidos` | `CASCADE` | `CASCADE` |
| `pedido_items` | `pieza_id` | `piezas` | `SET NULL` | `CASCADE` |

### 1.1. Por qué `RESTRICT` en lugar de `CASCADE`

En SQLite varias relaciones usaban `ON DELETE CASCADE`. En PostgreSQL se cambió a `RESTRICT` en los datos con historial:

- Si se borra una máquina, **no** deben desaparecer sus mantenimientos.
- Si se borra una pieza, **no** deben desaparecer las mermas ni las líneas históricas de pedidos.
- Si se borra una planta, **no** deben desaparecer sus pedidos.

`RESTRICT` obliga a decidir conscientemente: desactivar, archivar o mover los datos antes de borrar. Es más seguro para un sistema industrial.

### 1.2. Excepciones

- `perfiles.id → auth.users.id` usa `CASCADE` porque si Supabase Auth elimina la identidad, el perfil no debe quedar huérfano.
- `costos_*` usan `CASCADE` porque son datos derivados 1:1 sin historial propio.
- `pedido_items` usa `CASCADE` porque una línea no existe sin su pedido.

---

## 2. Restricciones únicas

| Restricción | Tabla | Columnas / condición | Para qué |
| --- | --- | --- | --- |
| `ux_empresa_unica` | `empresa` | expresión `(true)` | Una sola empresa. |
| `plantas_empresa_codigo_key` | `plantas` | `(empresa_id, codigo)` | No repetir código de planta. |
| `plantas_empresa_terminal_key` | `plantas` | `(empresa_id, terminal)` | No repetir terminal. |
| `maquinas_tag_key` | `maquinas` | `tag` | El tag identifica la máquina. |
| `piezas_sku_key` | `piezas` | `sku` | La app concilia pedidos por SKU. |
| `perfiles_nombre_usuario_key` | `perfiles` | `nombre_usuario` | Usuario corto distinto. |
| `ux_perfiles_un_dueno` | `perfiles` | `(empresa_id) WHERE rol = 'owner'` | Máximo un dueño, incluso con concurrencia. |
| `pedidos_codigo_key` | `pedidos` | `codigo` | Código de pedido distinto. |
| `pedido_items` | — | sin único | Un pedido puede repetir SKU en líneas distintas. |

Los UUID de `perfiles` ya son únicos por ser clave primaria.

---

## 3. Restricciones `CHECK`

### 3.1. Longitudes y valores

| Tabla | Regla |
| --- | --- |
| `empresa` | `nombre` y `sector` entre 1 y 120 caracteres (sin espacios sobrantes). |
| `plantas` | `nombre` 1–120; `codigo` y `terminal` 1–40. |
| `perfiles` | `nombre` 1–120; `nombre_usuario` cumple `^[a-z0-9][a-z0-9._-]{2,39}$`; `rol` en `owner/manager/worker`. |
| `maquinas` | `tag` 1–40; `nombre` 1–160; `detalles` ≤ 500 o nulo. |
| `piezas` | `sku` 1–60; `nombre` 1–160; `unidad` 1–40; `stock` y `stock_minimo` ≥ 0; `tamano` en `pequena/mediana/grande` o nulo. |
| `mermas` | `categoria` en `rotas/fueraDeMedida/incompletas`; `cantidad` > 0; `causa` 1–500. |
| `mantenimientos` | `cantidad_reemplazada`, `horas_detenidas`, `piezas_perdidas` ≥ 0; `causa` 1–500; si `cantidad_reemplazada > 0` entonces `pieza_id` no es nulo. |
| `pedidos` | `codigo` 1–40; `proveedor` 1–160; `tamano` válido o nulo; `estado` válido; coherencia estado/fechas (ver 3.2). |
| `pedido_items` | `sku` 1–60; `nombre` 1–160; `cantidad` > 0. |
| `costos_*` | costo ≥ 0. |

### 3.2. Coherencia estado/fechas de un pedido

```sql
(estado = 'En proceso'  and fecha_recepcion is null     and fecha_cancelacion is null)
or (estado = 'Confirmado' and fecha_recepcion is not null and fecha_cancelacion is null)
or (estado = 'Cancelado'  and fecha_cancelacion is not null and fecha_recepcion is null)
```

Esto impide, incluso por SQL administrativo, un pedido “Confirmado” sin fecha de recepción o un “Cancelado” sin fecha de cancelación.

---

## 4. Triggers

| Trigger | Tabla | Cuándo | Qué hace |
| --- | --- | --- | --- |
| `trg_*_actualizado` | empresa, plantas, perfiles, maquinas, piezas, pedidos, costos_* | `BEFORE UPDATE` | Asigna `actualizado_en = now()`. |
| `trg_plantas_limite` | `plantas` | `BEFORE INSERT` | Impide una cuarta planta. |
| `trg_plantas_minimo` | `plantas` | `BEFORE DELETE` | Impide quedarse sin plantas. |
| `trg_perfiles_proteger` | `perfiles` | `BEFORE UPDATE` | Evita autoascensos y cambios de identidad. |
| `trg_pedidos_transicion` | `pedidos` | `BEFORE UPDATE` | Valida el cambio de estado y completa fechas. |
| `trg_piezas_catalogo` | `piezas` | `BEFORE UPDATE` | Un trabajador solo puede cambiar `stock`. |
| `trg_mantenimientos_pieza` | `mantenimientos` | `BEFORE INSERT OR UPDATE OF pieza_id, maquina_id` | La pieza debe pertenecer a la máquina. |

### 4.1. Funciones de autorización (no son triggers)

| Función | Devuelve | Uso |
| --- | --- | --- |
| `fn_usuario_activo()` | boolean | ¿El usuario del JWT tiene perfil activo? |
| `fn_rol_actual()` | text o null | Rol efectivo (`owner`, `manager`, `worker`). |
| `fn_es_dueno()` | boolean | Rol = `owner`. |
| `fn_es_gestor()` | boolean | Rol `owner` o `manager`. |

Todas son `SECURITY DEFINER` con `set search_path = ''` para evitar manipulación del `search_path`.

---

## 5. Máquina de estados de `pedidos`

```mermaid
stateDiagram-v2
    [*] --> EnProceso : INSERT
    EnProceso --> Confirmado : UPDATE estado + fecha_recepcion
    EnProceso --> Cancelado : UPDATE estado + fecha_cancelacion
    Confirmado --> [*]
    Cancelado --> [*]
```

Reglas del trigger `fn_validar_transicion_pedido`:

1. No se puede cambiar `planta_id`, `codigo` ni `fecha_creacion`.
2. Si el pedido ya no está `En proceso`, no puede cambiar de estado.
3. Solo se permite `En proceso → Confirmado` o `En proceso → Cancelado`.
4. Al confirmar, se completa `fecha_recepcion` si venía nula y se limpia `fecha_cancelacion`.
5. Al cancelar, se completa `fecha_cancelacion` si venía nula y se limpia `fecha_recepcion`.

La política RLS de `UPDATE` solo deja ver pedidos `En proceso`, así que un pedido cerrado ni siquiera aparece como actualizable desde la app.

---

## 6. Concurrencia

Dos administradores pueden guardar al mismo tiempo. El diseño considera estos casos:

| Caso | Protección |
| --- | --- |
| Dos altas de planta a la vez | `pg_advisory_xact_lock` por `empresa_id` + conteo dentro de la misma transacción. |
| Dos bajas de planta a la vez | El mismo bloqueo por `empresa_id`. |
| Dos dueños a la vez | Índice único parcial `ux_perfiles_un_dueno`. |
| SKU, tag, código o usuario repetido | Restricciones `UNIQUE`. |
| Dos pedidos con el mismo código | `pedidos_codigo_key`. |
| Actualización simultánea de stock | La transacción de la app debe usar `stock = stock + delta`; el `CHECK (stock >= 0)` evita negativos. |

> **Limitación honesta:** el bloqueo de plantas es por transacción. Si en el futuro se permite más de una empresa, el mismo patrón sigue funcionando porque la llave es `empresa_id`.

---

## 7. Reglas que la base NO impone (y por qué)

| Regla de la app | Dónde vive | Por qué no está en la base |
| --- | --- | --- |
| PIN de 4 a 6 dígitos | `businessRules.js` (`esPinTrabajadorValido`) | La autenticación se delega a Supabase Auth; el PIN está pendiente de decisión. |
| Contraseña de 8 caracteres para gerente/dueño | `businessRules.js` + `config.toml` | Auth valida la contraseña; no se guarda en `perfiles`. |
| Un gerente no crea gerentes | `businessRules.js` + RLS/trigger | El trigger impide que un gerente cambie un perfil a `manager`; el alta de cuentas se hace con Admin API. |
| El pedido debe tener al menos una línea | `AppContext.js` | El pedido puede crearse vacío y llenarse después; forzarlo en la base complicaría la transición. |
| La pieza del pedido debe ser de la planta del pedido | No existe hoy | La app concilia por SKU y no valida planta; no se inventa la regla. |
| La merma descuenta stock | No existe hoy | La app registra mermas como historial; el ajuste es una acción separada. |
| El mantenimiento descuenta stock | `AppContext.js` lo hace como operación | Pendiente: a diferencia de la recepción de pedidos (ver fila siguiente), el mantenimiento todavía no tiene su equivalente en una función de Postgres. |

**Actualización (migración 06):** la recepción de pedidos **ya no** es una excepción. `fn_confirmar_pedido` (`supabase/migrations/20261201090000_06_recepcion_pedido.sql`) aplica el stock recibido y confirma el pedido en una sola transacción, con bloqueo de fila (`for update`) para dos confirmaciones simultáneas e idempotencia si el pedido ya estaba cerrado. Exige que cada línea tenga una pieza vinculada por id o por SKU antes de tocar inventario; si no la tiene, rechaza la confirmación en vez de adivinar o crear la pieza sola (ver el comentario al inicio de esa migración para la comparación con el comportamiento de SQLite).
| Formato `DD/MM/YYYY` | Interfaz | La base guarda `date`/`timestamptz`, no texto formateado. |

---

## 8. Códigos de error esperados

| Situación | SQLSTATE | Se captura como |
| --- | --- | --- |
| Valor fuera de `CHECK` | `23514` | `check_violation` |
| Clave única repetida | `23505` | `unique_violation` |
| Clave foránea inexistente o borrado restringido | `23503` | `foreign_key_violation` |
| Permiso insuficiente por trigger | `42501` | `insufficient_privilege` |
| RLS bloquea filas | — | La consulta devuelve 0 filas (no error). |

La prueba `supabase/tests/02_integridad_test.sql` verifica estos comportamientos y termina con `ROLLBACK`.

---

## 9. Transacciones

- Cada migración se aplica en orden y Supabase CLI las registra en `supabase_migrations.schema_migrations`.
- Los scripts de datos de prueba usan `BEGIN … COMMIT`.
- Las pruebas de integridad y RLS usan `BEGIN … ROLLBACK` para no dejar residuos.
- La recepción de un pedido, cuando se integre la app, deberá ser **una sola transacción**: actualizar el pedido, sumar stock y registrar la recepción. Hoy la base prepara las tablas, pero la transacción de la app es trabajo posterior.
