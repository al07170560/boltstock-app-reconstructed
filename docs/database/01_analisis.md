# 01. Análisis y alcance del diseño de base de datos

**Proyecto:** BoltStock Industrial (`recovered-apk`)
**Motor propuesto:** PostgreSQL 17 sobre Supabase
**Fecha de preparación:** 30 de noviembre de 2026
**Estado:** diseñado y preparado, **pendiente de aprobación del profesor**

---

## 1. Para qué sirve este documento

Este documento explica **qué se diseñó, por qué se tomó cada decisión y qué queda fuera**. No describe una base que ya esté funcionando: describe una base **preparada para ejecutarse cuando el profesor lo autorice**.

La regla principal de este trabajo fue:

> Primero se documenta y se prepara todo; después se ejecuta, y solo con autorización.

Por eso ningún archivo de este repositorio se ha aplicado todavía a un proyecto remoto. Las migraciones, los datos y las pruebas están escritos, pero no ejecutados.

---

## 2. Punto de partida: qué existe hoy en la aplicación

El proyecto ya tenía una base local para el prototipo. Se revisaron estos archivos:

| Archivo | Qué aporta |
| --- | --- |
| `src/database/schema.sql` | Esquema SQLite con 9 tablas de dominio más `app_state`. |
| `src/database/README.md` | Explica las 10 tablas, el uso de transacciones y los ejemplos CRUD. |
| `src/database/relationalProjection.js` | Convierte los datos de la app a las tablas relacionales. |
| `src/services/database.js` | Abre la base SQLite persistente, migra desde AsyncStorage y usa transacciones. |
| `src/data/initialData.js` | Catálogo inicial: 1 empresa, 3 plantas, 3 máquinas, 11 piezas y 3 pedidos. |
| `src/domain/businessRules.js` | Reglas: roles, máximo 3 plantas, categorías de merma, estados de pedido, PIN de 4 a 6 dígitos. |
| `src/context/AppContext.js` | Estado real de la app, operaciones, persistencia y validación de permisos. |
| `README.md` | Funcionalidad general y roles del producto. |

### 2.1. Las 10 tablas actuales

La base SQLite contiene:

1. `empresa`
2. `plantas`
3. `usuarios`
4. `maquinas`
5. `piezas`
6. `mermas`
7. `mantenimientos`
8. `pedidos`
9. `pedido_items`
10. `app_state` (interna, guarda JSON de la interfaz)

### 2.2. Qué se conserva y qué cambia

| Elemento actual | Decisión en PostgreSQL | Motivo |
| --- | --- | --- |
| `empresa` | Se conserva | Es el dato raíz del MVP. |
| `plantas` | Se conserva | La app filtra todo por planta. |
| `usuarios` | Se reemplaza por `perfiles` | La identidad y la contraseña las administra Supabase Auth, no una tabla propia. |
| `maquinas` | Se conserva | Catálogo operativo. |
| `piezas` | Se conserva, sin columnas de costo | El costo se separa por seguridad (ver sección 4). |
| `mermas` | Se conserva | Historial de piezas dañadas. |
| `mantenimientos` | Se conserva | Historial de paros y refacciones. |
| `pedidos` | Se conserva | Órdenes por planta. |
| `pedido_items` | Se conserva | Detalle histórico del pedido. |
| `app_state` | **No se traslada** | Es una solución de persistencia local de SQLite, no un dato de negocio. En Supabase el estado de pantalla lo maneja la app, no la base. |
| `costo_unitario` en `piezas` | Se mueve a `costos_piezas` | RLS no puede ocultar una columna; sí puede ocultar filas. |
| `costo_hora_detenida` en `maquinas` | Se mueve a `costos_maquinas` | Misma razón. |
| `credencial_hash` en `usuarios` | **No se migra** | La contraseña y el hash los administra Supabase Auth. No se copian credenciales locales. |

Resultado: **11 tablas de aplicación** en PostgreSQL.

---

## 3. Funcionalidad que la base debe soportar

Se tomó como fuente de verdad el comportamiento actual de la app, no una idea futurista. La base debe permitir:

1. **Empresa única** editable por dueño o gerente.
2. **De 1 a 3 plantas** por empresa, con código y terminal únicos.
3. **Usuarios con rol** `owner`, `manager` o `worker`.
4. **Catálogo** de máquinas y piezas por planta/máquina.
5. **Inventario** con stock y stock mínimo; el stock nunca es negativo.
6. **Mermas** en tres categorías: `rotas`, `fueraDeMedida`, `incompletas`.
7. **Mantenimientos** con horas detenidas, piezas reemplazadas y piezas perdidas.
8. **Pedidos** con estados `En proceso`, `Confirmado`, `Cancelado`.
9. **Detalle de pedido** con SKU y nombre históricos.
10. **Costos** de pieza y de hora detenida, visibles solo para dueño y gerente.

---

## 4. Decisiones de diseño explicadas en simple

### 4.1. Una sola empresa

`AppContext.js` mantiene una `empresaPrincipal`, y la app no tiene un selector para crear empresas distintas. Por eso la base impide una segunda fila con un índice único sobre una expresión constante (`ux_empresa_unica`).

**Consecuencia:** si en el futuro se quiere multiempresa, hay que quitar ese índice y agregar `empresa_id` a más tablas. Hoy no se inventa esa función.

### 4.2. Perfiles enlazados a `auth.users`

En lugar de guardar contraseñas, la tabla `perfiles` referencia `auth.users(id)`:

- `auth.users` la administra Supabase Auth.
- `perfiles` guarda el rol, el nombre visible, el nombre de usuario, la planta y si está activo.
- El rol **nunca** se lee de metadata que el usuario pueda editar.

**Por qué:** evita repetir el error típico de guardar contraseñas o hashes en una tabla propia. La app ya usa un hash local como prototipo, pero un backend real debe delegar la autenticación.

### 4.3. Costos en tablas separadas

PostgreSQL aplica RLS **por fila, no por columna**. Si `costo_unitario` viviera dentro de `piezas`, un trabajador que puede leer el inventario también podría leer el costo.

Solución:

- `costos_piezas (pieza_id PK, costo_unitario)`
- `costos_maquinas (maquina_id PK, costo_hora_detenida)`

Ambas son 1:1 con su entidad. Si no hay fila, el costo **no está configurado**, que es exactamente lo que la app muestra hoy.

**Esto es una desviación deliberada del esquema SQLite** y está documentada en `04_integridad_referencial.md` y `05_matriz_permisos.md`.

### 4.4. Fechas

- Días operativos (`fecha_creacion`, `fecha_llegada`, `fecha_recepcion`, `fecha_cancelacion`, `mermas.fecha`): tipo `date`.
- Momentos exactos (`mantenimientos.fecha`, marcas de creación/actualización): `timestamptz`.

La app muestra `DD/MM/YYYY`, pero eso es formato de pantalla. La base guarda el dato, no el texto formateado.

### 4.5. Estados y categorías

Se usan exactamente los valores que ya existen en el código:

- Pedidos: `En proceso`, `Confirmado`, `Cancelado` (`normalizarEstadoPedido` en `businessRules.js`).
- Merma: `rotas`, `fueraDeMedida`, `incompletas` (`CATEGORIAS_MERMA`).
- Tamaño: `pequena`, `mediana`, `grande`.

No se agregan estados nuevos.

### 4.6. Nombre de usuario y correo

La app usa un “usuario” corto para iniciar sesión. Supabase Auth usa correo y contraseña. Por eso:

- `perfiles.nombre_usuario` es el nombre visible y único (por ejemplo `dueno.demo`).
- El correo real vive en `auth.users.email`.
- El inicio de sesión de producción se hará con el correo; la app puede seguir mostrando el nombre de usuario.

### 4.7. PIN de trabajador: decisión pendiente

La app permite que un trabajador entre con un PIN de 4 a 6 dígitos (`esPinTrabajadorValido`). Supabase Auth exige contraseñas de al menos 6 caracteres y no maneja PIN por sí solo.

**No se inventó una solución.** Opciones posibles, para discutir con el profesor:

1. Que el trabajador use correo y contraseña normal.
2. Que el PIN se valide contra una función del servidor con una cuenta técnica (más complejo y con riesgos).
3. Que el PIN sea solo un acceso local y no se considere autenticación de producción.

Mientras no se decida, la base **no guarda PIN ni contraseñas**.

---

## 5. Lo que este diseño NO hace

Para evitar promesas falsas:

- **No** integra Supabase en la app todavía.
- **No** crea usuarios reales ni contraseñas.
- **No** ejecuta migraciones ni `supabase db push`.
- **No** configura Storage: no se identificaron archivos o imágenes subidas por el usuario.
- **No** implementa pagos, facturación ni moneda: la app no tiene columna de moneda.
- **No** implementa multiempresa.
- **No** implementa notificaciones push, respaldos automáticos ni auditoría avanzada.
- **No** resuelve el PIN del trabajador.
- **No** implementa el alta de cuentas desde la app: el perfil se crea con `service_role` o una Edge Function, y ese flujo queda para la integración.
- **No** reemplaza la base SQLite actual: la app sigue funcionando como antes hasta que se apruebe y se haga la integración.

---

## 6. Riesgos identificados y cómo se atendieron

| Riesgo | Atención en este diseño |
| --- | --- |
| Ejecutar SQL sin permiso | Todos los archivos declaran “PREPARADO PENDIENTE DE EJECUCIÓN”; el profesor debe aprobar. |
| Mezclar cambios del usuario con la entrega | Solo se versionan `docs/`, `supabase/`, `scripts/` y `.gitignore`. |
| Guardar secretos en Git | `.env*` está ignorado; `.env.example` solo tiene nombres de variables. |
| Que un trabajador vea costos | Tablas separadas + RLS + permisos explícitos + prueba `03_rls_test.sql`. |
| Que un usuario se ascienda de rol | Trigger `fn_proteger_perfil` + RLS. |
| Que se borre el historial | `ON DELETE RESTRICT` en mermas y mantenimientos. |
| Que se dupliquen datos al reejecutar | UUID deterministas y `ON CONFLICT DO NOTHING` en el catálogo. |
| Que se carguen usuarios demo en producción | `seed.sql` vacío y `[db.seed] enabled = false`. |
| Que las pruebas dejen datos | `02` y `03` terminan en `ROLLBACK`; `04_limpiar_datos_prueba.sql` limpia lo demás. |

---

## 7. Cómo se compone la entrega

```
docs/database/
  01_analisis.md
  02_modelo_entidad_relacion.md
  03_diccionario_datos.md
  04_integridad_referencial.md
  05_matriz_permisos.md
  06_plan_pruebas.md
  07_guia_despliegue.md
  08_informe_profesor.md
  diagrama_er.mmd
  diagrama_er.svg

supabase/
  config.toml
  seed.sql
  migrations/
    20261130120000_01_schema.sql
    20261130120100_02_constraints_indexes.sql
    20261130120200_03_auth_profiles.sql
    20261130120300_04_rls_permissions.sql
    20261130120400_05_initial_data.sql
    20261201090000_06_recepcion_pedido.sql
    20261201100000_07_fix_proteger_perfil.sql
  tests/
    01_esquema_test.sql
    02_integridad_test.sql
    03_rls_test.sql

scripts/database/
  01_crear_usuarios_prueba.mjs
  02_perfiles_y_datos_prueba.sql
  03_verificacion_previa.sql
  04_limpiar_datos_prueba.sql
  validar_estatico.mjs

.env.example
```

---

## 8. Criterio de aceptación

El diseño se considera listo para revisión cuando:

1. Las 11 tablas, sus llaves y restricciones están definidas.
2. Cada tabla tiene RLS y al menos una política.
3. Los roles y permisos coinciden con `AppContext.js` y `businessRules.js`.
4. El catálogo inicial coincide con `src/data/initialData.js`.
5. Existe un plan de pruebas ejecutable y reversible.
6. Existe una guía de despliegue que no pide secretos por el chat.
7. Nada se ha ejecutado todavía.

Ese criterio se cumple en los archivos de esta carpeta. La ejecución queda pendiente de la autorización del profesor.
