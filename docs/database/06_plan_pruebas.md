# 06. Plan de pruebas

**Estado:** preparado, no ejecutado.
**Objetivo:** comprobar que el esquema, las restricciones y RLS funcionan **antes** de aprobar su uso en la app.

Existen dos niveles:

1. **Validación estática** (no toca base de datos): `scripts/database/validar_estatico.mjs`.
2. **Pruebas SQL** (requieren una base con las migraciones aplicadas): `supabase/tests/01..03`.

---

## 1. Requisitos

### 1.1. Para la validación estática

- Node.js 18 o superior (el proyecto usa Node 24).
- No requiere Docker, Supabase CLI ni conexión a internet.

```powershell
cd "ruta\a\recovered-apk"
node scripts/database/validar_estatico.mjs
```

Salida esperada:

```
OK: la preparación estática es coherente.
Esto NO prueba que las migraciones se apliquen ni que RLS funcione en ejecución.
```

### 1.2. Para las pruebas SQL

Se necesita **una base desechable**, nunca producción:

- Opción A: Supabase local con Docker (`npx supabase start`).
- Opción B: proyecto de Supabase exclusivo para pruebas.

Y el cliente `psql` (viene con PostgreSQL o con el contenedor local).

> **Advertencia:** `supabase db reset` **borra** la base local y vuelve a aplicar migraciones. No lo ejecutes en un proyecto remoto con datos reales. Para remoto, usa `supabase db push` solo después de la aprobación y con respaldo.

---

## 2. Preparación de una base local

```powershell
cd "ruta\a\recovered-apk"

# 1. Iniciar servicios locales (requiere Docker Desktop encendido)
npx --yes supabase@2.122.1 start

# 2. Aplicar las 5 migraciones desde cero
#    (esto es una ejecución real: solo hazlo con autorización)
npx --yes supabase@2.122.1 db reset

# 3. Cadena de conexión local típica
#    postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

Si el puerto cambió, ejecuta `npx supabase status` y usa la cadena que muestre.

---

## 3. Prueba 01: estructura, RLS, restricciones e índices

**Archivo:** `supabase/tests/01_esquema_test.sql`
**Modifica datos:** no.
**Requiere usuarios:** no.

```powershell
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" `
  -v ON_ERROR_STOP=1 `
  -f supabase/tests/01_esquema_test.sql
```

| ID | Qué comprueba | Resultado esperado |
| --- | --- | --- |
| E-01 | Existen las 11 tablas | Ninguna falta. |
| E-02 | No existe `app_state` | La tabla no está en PostgreSQL. |
| E-03 | RLS habilitado en las 11 tablas | `relrowsecurity = true`. |
| E-04 | Cada tabla tiene al menos una política | `pg_policies` > 0. |
| E-05 | Índices/restricciones únicos | `ux_empresa_unica`, `plantas_empresa_codigo_key`, `plantas_empresa_terminal_key`, `maquinas_tag_key`, `piezas_sku_key`, `perfiles_nombre_usuario_key`, `ux_perfiles_un_dueno`, `pedidos_codigo_key`. |
| E-06 | Índices de consulta | `idx_mermas_fecha`, `idx_mantenimientos_maquina_fecha`, `idx_pedidos_planta_estado`, `idx_pedido_items_pedido`. |
| E-07 | Triggers de integridad | `trg_perfiles_proteger`, `trg_pedidos_transicion`, `trg_piezas_catalogo`, `trg_plantas_limite`, `trg_plantas_minimo`, `trg_mantenimientos_pieza`. |
| E-08 | `perfiles.id` referencia `auth.users` | Existe la FK. |
| E-09 | Catálogo inicial | 1 empresa, 3 plantas, 3 máquinas, 11 piezas, 3 pedidos, 5 líneas. |
| E-10 | Costos vacíos | 0 filas en `costos_piezas` y `costos_maquinas`. |
| E-11 | Mermas vacías | 0 filas (los datos demo no vienen en la migración). |

---

## 4. Prueba 02: integridad y acciones referenciales

**Archivo:** `supabase/tests/02_integridad_test.sql`
**Modifica datos:** sí, pero termina con `ROLLBACK`.
**Requiere usuarios:** no (las pruebas 9 y 10 se omiten si no hay perfiles).

```powershell
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" `
  -v ON_ERROR_STOP=1 `
  -f supabase/tests/02_integridad_test.sql
```

| ID | Caso | Resultado esperado |
| --- | --- | --- |
| I-01 | Insertar una segunda empresa | `unique_violation`. |
| I-02 | Insertar SKU duplicado | `unique_violation`. |
| I-03 | Insertar stock negativo | `check_violation`. |
| I-04 | Insertar pieza con máquina inexistente | `foreign_key_violation`. |
| I-05 | Borrar máquina con piezas | `foreign_key_violation` (RESTRICT). |
| I-06 | Borrar pedido con líneas | Las líneas se eliminan en cascada. |
| I-07 | Insertar una cuarta planta | `check_violation`. |
| I-08 | Reabrir un pedido confirmado | `check_violation`. |
| I-09 | Insertar un pedido confirmado sin fecha de recepción | `check_violation`. |
| I-10 | Mantenimiento con pieza de otra máquina | `check_violation`. |
| I-11 | Borrar pieza con mermas | `foreign_key_violation` (RESTRICT). |
| I-12 | `fn_confirmar_pedido` sobre un pedido en proceso, dos veces seguidas | Primera llamada: confirma y suma el stock de cada línea. Segunda llamada (reintento): no vuelve a sumar stock (idempotente). |
| I-13 | `fn_confirmar_pedido` sobre un pedido con una línea sin pieza vinculada ni SKU catalogado | `check_violation`; no se confirma el pedido ni se toca inventario. |

También se verifica que las pruebas 9 y 10 se omiten limpiamente si aún no hay perfiles (`AVISO` en lugar de fallo).

---

## 5. Prueba 03: RLS, roles y aislamiento

**Archivo:** `supabase/tests/03_rls_test.sql`
**Modifica datos:** sí, pero termina con `ROLLBACK`.
**Requiere:** 4 usuarios demo con perfiles.

### 5.1. Preparar usuarios

```powershell
# Variables SOLO en tu terminal. No las escribas en el chat ni en Git.
$env:SUPABASE_URL="https://TU_REFERENCIA.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="tu_llave_service_role"
$env:TEST_USER_PASSWORD="una-clave-ficticia-de-8+"

node scripts/database/01_crear_usuarios_prueba.mjs
```

Luego ejecuta `scripts/database/02_perfiles_y_datos_prueba.sql` en el editor SQL del **proyecto de pruebas**.

### 5.2. Ejecutar

```powershell
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" `
  -v ON_ERROR_STOP=1 `
  -f supabase/tests/03_rls_test.sql
```

| ID | Caso | Resultado esperado |
| --- | --- | --- |
| R-01 | `anon` lee `empresa` | Error de permiso. |
| R-02 | `anon` lee `piezas` | Error de permiso. |
| R-03 | Trabajador lee empresa | 1 fila. |
| R-04 | Trabajador lee máquinas | 3 filas. |
| R-05 | Trabajador lee costos de piezas | 0 filas. |
| R-06 | Trabajador lee costos de máquinas | 0 filas. |
| R-07 | Trabajador lee perfiles | Solo 1 (el propio). |
| R-08 | Trabajador registra merma propia | Permitido. |
| R-09 | Trabajador registra merma a nombre de otro | Rechazado. |
| R-10 | Trabajador ajusta stock | Permitido. |
| R-11 | Trabajador cambia SKU | Rechazado por trigger. |
| R-12 | Trabajador cambia su nombre | Permitido. |
| R-13 | Trabajador se asciende a `owner` | Rechazado. |
| R-14 | Trabajador crea planta | Rechazado. |
| R-15 | Confirmar pedido “En proceso” | Permitido. |
| R-16 | Reabrir pedido confirmado | 0 filas actualizadas. |
| R-17 | Gerente lee costos | 0 al inicio; 1 tras configurar. |
| R-18 | Gerente ve perfiles | 3 (él + 2 trabajadores). |
| R-19 | Gerente no ve al dueño | 0. |
| R-20 | Gerente edita nombre de trabajador | Permitido. |
| R-21 | Gerente asciende a `owner` | Rechazado. |
| R-22 | Gerente crea cuarta planta | Rechazado. |
| R-23 | Dueño ve costos | 1. |
| R-24 | Dueño ve 4 perfiles | 4. |
| R-25 | Dueño edita empresa | Permitido. |
| R-26 | Dueño crea segundo `owner` | Rechazado. |
| R-27 | Dueño borra un perfil con `DELETE` | Rechazado (sin GRANT). |
| R-28 | Perfil inactivo lee empresa | 0 filas. |
| R-29 | Perfil inactivo lee piezas | 0 filas. |
| R-30 | Perfil inactivo lee su propio perfil | 1 fila. |

---

## 6. Prueba 04: idempotencia de los datos iniciales

No está en un archivo separado porque se puede comprobar con una consulta:

```sql
-- Después de aplicar la migración 05:
select count(*) from public.empresa;      -- 1
select count(*) from public.plantas;      -- 3
select count(*) from public.maquinas;     -- 3
select count(*) from public.piezas;       -- 11
select count(*) from public.pedidos;      -- 3
select count(*) from public.pedido_items; -- 5
```

Si se vuelve a ejecutar la migración 05 sobre una base que ya tiene esos UUID, `ON CONFLICT DO NOTHING` evita duplicados. **No se debe reejecutar una migración ya registrada**; esto es una red de seguridad, no el flujo normal.

---

## 7. Prueba 05: limpieza de datos demo

**Archivo:** `scripts/database/04_limpiar_datos_prueba.sql`
**Modifica datos:** sí, borra solo lo creado por el script 02.

Después de ejecutarlo, los conteos de `mermas_demo`, `mantenimientos_demo`, `pedido_demo` y `perfiles_demo` deben ser 0.

Las identidades de `auth.users` se eliminan aparte, desde el panel de Auth o con la Admin API. El script SQL no las toca.

---

## 8. Qué NO cubren estas pruebas

- **No** prueban la app móvil ni el cliente de Supabase.
- **No** prueban la integración de la app con Supabase (todavía no existe).
- **No** prueban concurrencia real con dos sesiones simultáneas; el diseño usa bloqueos y restricciones, pero una prueba de carga queda fuera de este alcance.
- **No** prueban rendimiento ni volúmenes grandes.
- **No** prueban respaldos, restauración ni recuperación ante desastres.
- **No** prueban la creación de usuarios en Auth más allá del script.
- **No** sustituyen la revisión del profesor.

---

## 9. Evidencia sugerida para la entrega

1. Captura de `node scripts/database/validar_estatico.mjs` con código 0.
2. Captura de `01_esquema_test.sql` con el `NOTICE` final.
3. Captura de `02_integridad_test.sql` con el `NOTICE` final y el `ROLLBACK`.
4. Captura de `03_rls_test.sql` con el `NOTICE` final y el `ROLLBACK`.
5. Conteos de las 11 tablas antes y después.
6. Captura de `supabase status` (sin mostrar llaves).

Nunca incluyas en la evidencia:

- `service_role` key.
- Contraseñas.
- Cadenas de conexión con usuario/contraseña.
- Correos reales de personas.

---

## 10. Criterio de aprobación de las pruebas

| Nivel | Criterio |
| --- | --- |
| Estático | 0 errores, 0 secretos detectados. |
| Esquema | Las 11 tablas, RLS y triggers existen. |
| Integridad | Los 11 casos de la prueba 02 se comportan como se espera. |
| RLS | Los 30 casos de la prueba 03 se comportan como se espera. |
| Limpieza | Las pruebas no dejan filas (ROLLBACK) y el script 04 deja 0 registros demo. |

Si algún caso falla, **no se solicita aprobación todavía**: se corrige la migración y se repite.
