# Auditoría — BoltStock Industrial — 2026-12-01
## Parche: SKU único, recepción de pedidos y protección de costos

> Esta sección está lista para pegarse tal cual en el Google Doc de auditoría
> (sin tocar el contenido de otros compañeros). No se pudo editar el Doc
> directamente desde el agente: ver "Pendientes" al final.

### 1. Resumen de los cambios y flujos conservados

Se mantuvo toda la lógica de negocio, pantallas, navegación y roles existentes
(trabajador / gerente / dueño, inventario, mermas, mantenimiento, pedidos,
costos de producción). Se corrigieron tres inconsistencias puntuales
encontradas en el código real (no hipotéticas):

1. **SKU duplicado**: `piezas.sku` no tenía restricción de unicidad en SQLite
   (sí la tenía ya el diseño de Postgres). Ahora es `UNIQUE` en ambos motores,
   y `buildRelationalProjection` rechaza con un mensaje claro cualquier
   duplicado antes de tocar la base.
2. **Pedido confirmado sin ajuste de stock**: `recibirPedido` identificaba la
   pieza por `sku === item.sku || nombre === item.nombre` en todas las
   máquinas; si el pedido se creó con un SKU libre no catalogado (mismo caso
   que `CP-MER-04` en mermas), el pedido quedaba "Confirmado" sin sumar stock
   a ninguna pieza. Ahora se identifica por `id` (o por SKU como respaldo en
   pedidos antiguos, seguro porque el SKU ya es único) y, si el código
   realmente no existe en el catálogo, se da de alta la pieza en vez de
   perder las unidades recibidas.
3. **Reescritura masiva**: cada escritura en SQLite borraba las 8 tablas de
   dominio completas y las reinsertaba enteras. Ahora se compara lo que ya
   hay contra lo que se necesita (`projectionDiff.diffRows`, función pura con
   pruebas propias) y solo se ejecutan los `INSERT`/`UPDATE`/`DELETE` de las
   filas que cambiaron. Además, confirmar un pedido (pedido + stock) se
   guarda en una sola transacción (`storage.setItems`), no en dos escrituras
   separadas.

**PIN y costos**: se revisó si el PIN de trabajador (4–6 dígitos) debía
tratarse como identidad verificable para operaciones remotas. Se confirmó que
el diseño ya existente separa ambos casos correctamente (ver auditoría de
seguridad, punto 4) y no requería cambios de código, solo verificación.

### 2. Auditoría de coherencia

| Rubro | Estado | Evidencia |
| --- | --- | --- |
| Coherencia con el MVP | **CUMPLE** | `recibirPedidoEnCatalogo` y `crearPedido` siguen usando los mismos campos/roles de `AppContext.js`; no se agregó ningún estado ni flujo nuevo fuera de lo documentado en `BITACORA_Y_CASOS_DE_PRUEBA_BOLTSTOCK.md` sección 5. |
| Normalización e integridad (SQLite) | **CUMPLE** | `src/database/schema.sql` y `src/services/database.js`: `piezas.sku TEXT NOT NULL UNIQUE`. Detección temprana de duplicados en `src/database/relationalProjection.js` (líneas ~119-134). |
| Normalización e integridad (Postgres) | **CUMPLE** (diseñado, no desplegado) | `piezas_sku_key unique(sku)` ya existía desde la migración 02; nueva migración 06 agrega `fn_confirmar_pedido` con bloqueo de fila (`for update`) e idempotencia. |
| Calidad de código | **CUMPLE** | `npm run lint` sin errores sobre los 8 archivos modificados/creados. |
| Seguridad — costos protegidos | **CUMPLE (ya existía)** | `supabase/migrations/20261130120300_04_rls_permissions.sql`: políticas `costos_piezas_gestor` / `costos_maquinas_gestor` limitan **todas** las operaciones (incluido `SELECT`) a `fn_es_gestor()`. Un trabajador recibe 0 filas, no un error silencioso. Prueba `R-05`/`R-06` en `supabase/tests/03_rls_test.sql`. |
| Seguridad — autoascenso de rol/ámbito | **CUMPLE (ya existía)** | `fn_proteger_perfil` (migración 03) impide que un usuario cambie su propio `rol`, `activo`, `planta_id` o `nombre_usuario`; impide un segundo `owner` (`ux_perfiles_un_dueno`). Pruebas `R-13`, `R-21`, `R-26`. |
| Seguridad — escritura directa que saltaría reglas de inventario | **CUMPLE** | `fn_confirmar_pedido` exige pieza vinculada por id o SKU antes de sumar stock; si no existe, rechaza con `check_violation` en vez de adivinar o crear la pieza sola (deliberadamente más estricto que SQLite local, ver comentario al inicio de la migración 06). |
| Eficiencia (escrituras SQLite) | **CUMPLE** | `replaceRelationalProjection` ya no reescribe 8 tablas completas en cada operación; usa diferencias puntuales. |
| Despliegue remoto en Supabase | **BLOQUEADO** | No se completó `supabase login` ni `supabase link`: no hay referencia de proyecto ni token de acceso disponibles para este agente. Ver "Pendientes". |
| Auditoría publicada en Google Docs | **BLOQUEADO** | El navegador integrado no pudo abrir ninguna pestaña (`page_crashed`) y no hay integración de la API de Google Docs disponible. Ver "Pendientes". |

### 3. Matriz de pruebas (resultados reales)

**Local — `node --test` (29/29, entorno: Node 24.22.0, Windows)**

| Caso | Resultado |
| --- | --- |
| Detección de SKU duplicado (`relationalProjection.test.js`, nuevo caso dentro de las pruebas existentes) | ✔ Pasa |
| `diffRows`: borrar solo lo que falta, insertar solo lo nuevo, actualizar solo lo que cambió, no-op si nada cambió, normaliza `0/1`↔booleano y `null`↔`undefined` (`projectionDiff.test.js`, 7 pruebas) | ✔ Pasa |
| Buscar pieza por SKU en todo el catálogo sin ambigüedad (`businessRules.test.js`) | ✔ Pasa |
| Recepción por id suma stock a la pieza exacta, no por nombre (`businessRules.test.js`) | ✔ Pasa |
| Recepción de pedido histórico (sin `piezaId`) resuelve por SKU único | ✔ Pasa |
| Recepción con SKU libre/desconocido cataloga la pieza en vez de perder stock (CP-MER-04) | ✔ Pasa |
| Reintento de recepción sobre pedido ya confirmado/cancelado: no-op idempotente | ✔ Pasa |
| Suite completa previa (roles, mermas, mantenimiento, pedidos, migración de accesos) | ✔ Pasa (sin regresiones) |
| `npm run lint` | ✔ Sin errores |
| `python src\database\verify_database.py` (esquema SQLite, 10 tablas) | ✔ `OK: 10 tables; runtime schema matches; examples, migration, reopen and rollback verified.` |
| `npx expo export --platform android` (bundling completo) | ✔ 1100 módulos, sin errores |
| Instalación desde checkout limpio (`npm install` + todo lo anterior) en el clon de `Codigo---apk`, rama `feature/app-boltstock-editable` | ✔ Repetido con éxito, mismos resultados |

**Remoto (Supabase) — no ejecutado**

| Caso | Estado |
| --- | --- |
| `node scripts/database/validar_estatico.mjs` (6 migraciones, 11 tablas con RLS, sin secretos) | ✔ Pasa (91 comprobaciones) — **validación estática, no contra una base real** |
| `supabase/tests/01_esquema_test.sql`, `02_integridad_test.sql` (incluye los nuevos casos I-12/I-13 de `fn_confirmar_pedido`), `03_rls_test.sql` | **Sin ejecutar** — requieren un proyecto Supabase enlazado (`supabase link`) que no está disponible para este agente. |
| Flujo principal de la app contra Supabase real | **Sin ejecutar** — mismo motivo. |

### 4. Enlaces

- Rama de respaldo (repo con el que se venía trabajando):
  `https://github.com/al07170560/boltstock-app-reconstructed/tree/fix/sku-recepcion-costos`
  (PR sugerido: `https://github.com/al07170560/boltstock-app-reconstructed/pull/new/fix/sku-recepcion-costos`)
- Rama con el código editable en el repositorio pedido para esta entrega:
  `https://github.com/al07170560/Codigo---apk/tree/feature/app-boltstock-editable`
  (PR sugerido: `https://github.com/al07170560/Codigo---apk/pull/new/feature/app-boltstock-editable`)
- **`main` de `Codigo---apk` NO se modificó.** Sigue conteniendo solo la extracción cruda de la APK (`resources/`, `sources/`), commit `ead5f04`. El PR y el merge quedan pendientes (ver "Pendientes").
- Migraciones preparadas (sin aplicar): `supabase/migrations/20261130120000_01_schema.sql` … `20261201090000_06_recepcion_pedido.sql`.
- Evidencia de verificación remota: **no existe todavía**, porque no se desplegó ningún proyecto Supabase.

### 5. Dictamen técnico

El código editable, sus pruebas y el diseño de base de datos están completos,
probados localmente y listos para revisión. Los tres hallazgos del parche
(SKU duplicado, pedido confirmado sin stock, reescritura masiva) se
corrigieron con pruebas automatizadas que reproducen el error original antes
de la corrección (una de ellas, de hecho, detectó un bug real de mutación
introducido durante este mismo parche, antes de llegar a esta entrega). La
protección de costos y de ascenso de rol ya existía y se verificó con
evidencia concreta en vez de reconstruirse.

**La entrega se marca como PENDIENTE**, no como cerrada: faltan el PR+merge
en GitHub, el despliegue real en Supabase y la publicación en Google Docs
(este archivo es el contenido listo para esa publicación, pendiente de
pegarse).

### 6. Pendientes (un solo paso humano por bloqueo, agrupados)

1. **GitHub — abrir y fusionar el PR** (no se pudo automatizar: no hay `gh` CLI instalado ni integración de API de GitHub disponible en este entorno):
   - Entra a `https://github.com/al07170560/Codigo---apk/pull/new/feature/app-boltstock-editable`.
   - Revisa el diff, crea el Pull Request y fusiónalo a `main`.
2. **Supabase — desplegar las 6 migraciones**: falta la referencia del proyecto y la sesión de la CLI.
   - Comparte el enlace del panel (`https://supabase.com/dashboard/project/<project-ref>`) o indica si hay que crear un proyecto nuevo.
   - Ejecuta `npx supabase@2.122.1 login` en tu terminal (abre el navegador; el token queda solo en tu máquina) y después avísame para continuar con `link`, `db push --dry-run` y `db push`.
3. **Google Docs — pegar esta sección**: el navegador integrado de OpenCode no pudo abrir ninguna pestaña (`page_crashed`) y no hay una integración de la API de Docs autorizada.
   - Abre `https://docs.google.com/document/d/1CkzOSt74aoTs4F_MV-p9STdWPCVzLXaP-DC_hFO9pX4/edit` y pega el contenido de este archivo como la sección de esta fecha, o reconecta el navegador de OpenCode y pídeme que lo intente de nuevo.
