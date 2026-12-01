# 05. Matriz de permisos y seguridad (RLS)

La seguridad se aplica en **tres capas**:

1. **GRANT**: qué operaciones puede intentar un rol de PostgreSQL.
2. **RLS (Row Level Security)**: qué filas puede ver o modificar.
3. **Triggers**: qué columnas y transiciones son válidas.

Ninguna capa por sí sola es suficiente. Las tres están en `supabase/migrations/20261130120300_04_rls_permissions.sql` y `20261130120200_03_auth_profiles.sql`.

---

## 1. Roles de la aplicación

| Rol | Nombre en la app | Alcance |
| --- | --- | --- |
| `owner` | Dueño | Todo, incluida la empresa, el equipo y los costos. |
| `manager` | Gerente | Operaciones, catálogo, trabajadores y costos. No administra dueños. |
| `worker` | Trabajador | Operaciones e inventario. Nunca ve costos ni administra el catálogo. |

El rol se lee de `public.perfiles`, **no** de `user_metadata` ni de `app_metadata`. Así el usuario no puede cambiarlo desde el cliente.

---

## 2. Matriz por tabla y operación

Leyenda:

- ✅ permitido.
- ⚠️ permitido con restricciones (se explican abajo).
- ❌ no permitido.

### 2.1. Trabajador (`worker`)

| Tabla | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `empresa` | ✅ | ❌ | ❌ | ❌ |
| `plantas` | ✅ | ❌ | ❌ | ❌ |
| `perfiles` | ⚠️ solo su fila | ❌ | ⚠️ solo su `nombre` | ❌ |
| `maquinas` | ✅ | ❌ | ❌ | ❌ |
| `piezas` | ✅ | ❌ | ⚠️ solo `stock` | ❌ |
| `costos_piezas` | ❌ 0 filas | ❌ | ❌ | ❌ |
| `costos_maquinas` | ❌ 0 filas | ❌ | ❌ | ❌ |
| `mermas` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `mantenimientos` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `pedidos` | ✅ | ⚠️ solo “En proceso” | ⚠️ solo pedidos “En proceso” | ❌ |
| `pedido_items` | ✅ | ⚠️ solo pedidos “En proceso” | ❌ | ❌ |

### 2.2. Gerente (`manager`)

| Tabla | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `empresa` | ✅ | ❌ | ✅ | ❌ |
| `plantas` | ✅ | ✅ | ✅ | ✅ |
| `perfiles` | ⚠️ su fila + trabajadores | ❌ | ⚠️ solo trabajadores | ❌ |
| `maquinas` | ✅ | ✅ | ✅ | ✅ |
| `piezas` | ✅ | ✅ | ✅ | ✅ |
| `costos_piezas` | ✅ | ✅ | ✅ | ✅ |
| `costos_maquinas` | ✅ | ✅ | ✅ | ✅ |
| `mermas` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `mantenimientos` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `pedidos` | ✅ | ⚠️ solo “En proceso” | ⚠️ solo pedidos “En proceso” | ❌ |
| `pedido_items` | ✅ | ⚠️ solo pedidos “En proceso” | ❌ | ❌ |

### 2.3. Dueño (`owner`)

| Tabla | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `empresa` | ✅ | ❌ | ✅ | ❌ |
| `plantas` | ✅ | ✅ | ✅ | ✅ |
| `perfiles` | ✅ todos | ❌ | ✅ (con reglas) | ❌ |
| `maquinas` | ✅ | ✅ | ✅ | ✅ |
| `piezas` | ✅ | ✅ | ✅ | ✅ |
| `costos_piezas` | ✅ | ✅ | ✅ | ✅ |
| `costos_maquinas` | ✅ | ✅ | ✅ | ✅ |
| `mermas` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `mantenimientos` | ✅ | ⚠️ solo a su nombre | ❌ | ❌ |
| `pedidos` | ✅ | ⚠️ solo “En proceso” | ⚠️ solo pedidos “En proceso” | ❌ |
| `pedido_items` | ✅ | ⚠️ solo pedidos “En proceso” | ❌ | ❌ |

> **Importante:** aunque el dueño tenga `INSERT`/`DELETE` en `perfiles` a nivel de tabla, **no se le concede** ese GRANT. Las cuentas se crean y eliminan con la **Admin API de Supabase Auth**, no con SQL directo. Así se evita una identidad huérfana en `auth.users` o un perfil sin identidad.

> **Pendiente de integración:** después de crear la identidad con la Admin API, el perfil se crea con `service_role` o con una Edge Function administrativa. La app no recibe `INSERT` sobre `perfiles`. Ese flujo de alta de cuentas todavía no está implementado; en esta entrega solo existe el script manual `scripts/database/02_perfiles_y_datos_prueba.sql`.

---

## 3. Restricciones que explican los ⚠️

### 3.1. Perfil propio

El trigger `fn_proteger_perfil` permite que un usuario cambie **solo** `nombre` en su propia fila. No puede cambiar:

- `rol`
- `activo`
- `planta_id`
- `nombre_usuario`
- `id`
- `empresa_id`
- `creado_en`

### 3.2. Gerente y trabajadores

Un gerente puede editar el `nombre` de un trabajador, pero:

- no puede cambiar `nombre_usuario` (eso queda para el dueño o el administrador);
- no puede cambiar el rol a `manager` ni a `owner`;
- no puede editar a otro gerente ni al dueño.

### 3.3. Dueño

El dueño puede editar perfiles, pero:

- no puede quitarse el rol de `owner` (evita dejar la empresa sin dueño);
- no puede crear un segundo `owner` (índice único parcial);
- no puede borrar perfiles con `DELETE` (la eliminación se hace por Auth).

### 3.4. Piezas

Un trabajador puede actualizar `stock`, pero el trigger `fn_proteger_catalogo_pieza` rechaza cambios en:

- `maquina_id`
- `sku`
- `nombre`
- `stock_minimo`
- `unidad`
- `tamano`
- `creado_en`

### 3.5. Mermas y mantenimientos

- `INSERT` exige `registrado_por = auth.uid()`.
- No hay `UPDATE` ni `DELETE`: son registros históricos.
- Si se necesita corregir, se hace con un script administrativo y queda documentado.

### 3.6. Pedidos

- `INSERT` exige `estado = 'En proceso'` y fechas de recepción/cancelación nulas.
- `UPDATE` solo encuentra filas `En proceso`.
- El trigger valida la transición y completa la fecha correspondiente.
- No hay `DELETE`: se cancela, no se borra.

---

## 4. Políticas RLS implementadas

| Tabla | Política | Operación | Regla |
| --- | --- | --- | --- |
| `empresa` | `empresa_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `empresa` | `empresa_update_gestor` | UPDATE | `fn_es_gestor()` |
| `plantas` | `plantas_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `plantas` | `plantas_insert_gestor` | INSERT | `fn_es_gestor()` |
| `plantas` | `plantas_update_gestor` | UPDATE | `fn_es_gestor()` |
| `plantas` | `plantas_delete_gestor` | DELETE | `fn_es_gestor()` |
| `perfiles` | `perfiles_select_permitido` | SELECT | propia fila; dueño todo; gerente trabajadores |
| `perfiles` | `perfiles_update_permitido` | UPDATE | propia fila; dueño todo; gerente trabajadores |
| `maquinas` | `maquinas_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `maquinas` | `maquinas_insert_gestor` | INSERT | `fn_es_gestor()` |
| `maquinas` | `maquinas_update_gestor` | UPDATE | `fn_es_gestor()` |
| `maquinas` | `maquinas_delete_gestor` | DELETE | `fn_es_gestor()` |
| `piezas` | `piezas_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `piezas` | `piezas_insert_gestor` | INSERT | `fn_es_gestor()` |
| `piezas` | `piezas_update_authenticated` | UPDATE | `fn_usuario_activo()` + trigger de columnas |
| `piezas` | `piezas_delete_gestor` | DELETE | `fn_es_gestor()` |
| `costos_piezas` | `costos_piezas_gestor` | ALL | `fn_es_gestor()` |
| `costos_maquinas` | `costos_maquinas_gestor` | ALL | `fn_es_gestor()` |
| `mermas` | `mermas_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `mermas` | `mermas_insert_propia` | INSERT | activo y `registrado_por = auth.uid()` |
| `mantenimientos` | `mantenimientos_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `mantenimientos` | `mantenimientos_insert_propio` | INSERT | activo y `registrado_por = auth.uid()` |
| `pedidos` | `pedidos_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `pedidos` | `pedidos_insert_authenticated` | INSERT | activo, “En proceso”, sin fechas de cierre |
| `pedidos` | `pedidos_update_en_proceso` | UPDATE | activo y estado “En proceso” |
| `pedido_items` | `pedido_items_select_authenticated` | SELECT | `fn_usuario_activo()` |
| `pedido_items` | `pedido_items_insert_en_proceso` | INSERT | activo y pedido “En proceso” |

---

## 5. GRANT: mínimo privilegio

```sql
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select on ... to authenticated;          -- lectura operativa
grant select, insert, update, delete
  on costos_piezas, costos_maquinas to authenticated;  -- RLS filtra
grant insert, update, delete on plantas, maquinas, piezas to authenticated;
grant update on empresa, perfiles, piezas to authenticated;
grant insert on mermas, mantenimientos to authenticated;
grant insert, update on pedidos to authenticated;
grant insert on pedido_items to authenticated;

grant execute on function fn_usuario_activo(), fn_rol_actual(),
  fn_es_dueno(), fn_es_gestor() to authenticated;

grant all on all tables in schema public to service_role;
```

Notas:

- `anon` no recibe ningún permiso sobre tablas. Solo `usage` del esquema.
- Aunque `authenticated` tenga `GRANT` sobre una tabla, **RLS filtra las filas**. Por eso un trabajador puede tener `SELECT` sobre `costos_piezas` y aun así recibir **0 filas**.
- `service_role` omite RLS. Se usa únicamente en scripts administrativos y **nunca** en la app móvil.

---

## 6. Usuario inactivo

`fn_usuario_activo()` devuelve `false` si `perfiles.activo = false`.

Consecuencia:

- No puede leer empresa, plantas, máquinas, piezas, pedidos ni historial.
- Puede leer **su propia fila** de `perfiles` por la rama `id = auth.uid()`.
- No puede insertar pedidos, mermas ni mantenimientos.
- No se borra su historial: sigue existiendo para reportes.

Esto es intencional: **desactivar no es borrar**.

---

## 7. Acceso anónimo

`anon`:

- No tiene `SELECT` sobre ninguna tabla.
- No tiene `EXECUTE` sobre las funciones auxiliares.
- No puede iniciar operaciones sin autenticarse.

La app no usa `anon` para datos; solo para el flujo de Auth si se habilitara el registro (que está desactivado en `config.toml`).

---

## 8. Pruebas de seguridad

La prueba `supabase/tests/03_rls_test.sql` simula cuatro usuarios:

| Usuario | Rol |
| --- | --- |
| `dueno.demo` | owner |
| `gerente.demo` | manager |
| `trabajador.demo` | worker |
| `trabajador2.demo` | worker (se desactiva al final) |

Verifica, entre otras cosas:

1. `anon` no lee empresa ni piezas.
2. Un trabajador ve 3 máquinas, pero 0 costos.
3. Un trabajador solo ve su propio perfil.
4. Un trabajador puede registrar una merma propia, pero no a nombre de otro.
5. Un trabajador puede ajustar stock, pero no cambiar el SKU.
6. Un trabajador no puede autoascenderse a `owner`.
7. Un trabajador no puede crear plantas.
8. Un pedido “En proceso” se confirma; uno confirmado no se reabre.
9. Un gerente ve costos y a los trabajadores, pero no al dueño.
10. Un gerente no puede ascender a un trabajador a `owner`.
11. Un dueño ve todo y no puede crear un segundo `owner`.
12. Un perfil inactivo pierde el acceso operativo.

Toda la prueba termina en `ROLLBACK`.
