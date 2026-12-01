# 07. Guía de despliegue (solo después de la aprobación)

> **Detente.** Este documento describe cómo se ejecutará el diseño **cuando el profesor lo apruebe**. Nada de lo aquí descrito se ha ejecutado todavía en un proyecto remoto.

---

## 1. Resumen del orden

```
1. Crear proyecto en Supabase (lo hace el estudiante, en el panel)
2. Instalar/verificar Supabase CLI
3. Iniciar sesión (login) y enlazar (link)
4. Revisar el estado actual
5. Respaldar (si el proyecto ya tiene datos)
6. Aplicar migraciones (db push)
7. Verificar estructura y datos
8. Crear usuarios de prueba (opcional, solo en proyecto de pruebas)
9. Cargar datos demo (opcional, solo en proyecto de pruebas)
10. Ejecutar pruebas SQL
11. Integrar la app (trabajo posterior, fuera de este alcance)
```

Los pasos 1 a 5 no modifican el esquema. Los pasos 6 en adelante **sí**.

---

## 2. Crear el proyecto en Supabase

Esta parte la hace el estudiante desde el navegador. El agente no crea cuentas ni pide contraseñas.

1. Entrar a <https://supabase.com/dashboard>.
2. **New project**.
3. Elegir organización y nombre (por ejemplo `boltstock-industrial`).
4. Elegir región cercana.
5. Generar una **contraseña de base de datos** fuerte y guardarla en un gestor de contraseñas. **No se comparte por el chat ni se escribe en el repositorio.**
6. Esperar a que el proyecto termine de aprovisionarse.
7. Anotar el **Project Ref** (aparece en la URL del panel y en Settings → General).

> El proyecto gratuito puede pausarse por inactividad. Para pruebas alcanza; para producción se necesita un plan acorde.

---

## 3. Verificar la CLI

El proyecto usa Supabase CLI **v2** porque genera `config.toml`. La v3 genera `config.jsonc` y no es compatible con esta entrega.

```powershell
cd "ruta\a\recovered-apk"
npx --yes supabase@2.122.1 --version
```

Resultado esperado: una versión `2.x`.

Si se instala globalmente:

```powershell
npm install -g supabase@2.122.1
supabase --version
```

> No se agregó `supabase` como `devDependency` para no mezclar este trabajo con los cambios pendientes de `package.json` y `package-lock.json`.

---

## 4. Iniciar sesión y enlazar

```powershell
npx --yes supabase@2.122.1 login
```

Esto abre el navegador para autorizar la CLI. El token queda en la configuración local de Supabase, **no** en el repositorio.

```powershell
npx --yes supabase@2.122.1 projects list
npx --yes supabase@2.122.1 link --project-ref TU_PROJECT_REF
```

`link` puede pedir la contraseña de la base. Es la del proyecto, no la de tu cuenta. No la pegues en el chat.

Al enlazar se crea `supabase/.temp/project-ref`, que ya está ignorado por `supabase/.gitignore`.

---

## 5. Revisar antes de tocar

### 5.1. Ver el estado

```powershell
npx --yes supabase@2.122.1 status
npx --yes supabase@2.122.1 migration list
```

### 5.2. Consulta de verificación previa

Abre `scripts/database/03_verificacion_previa.sql` y ejecútalo en el **SQL Editor** del proyecto (o con `psql`). Es solo lectura.

Debes confirmar:

- No existen las 11 tablas de la aplicación.
- `supabase_migrations.schema_migrations` está vacío o no existe.
- `auth.users` está vacío o solo tiene cuentas creadas a propósito.

**Si las tablas ya existen, detente** e informa al profesor. No ejecutes `db push` sobre un esquema desconocido.

---

## 6. Respaldo (si el proyecto ya tiene datos)

En un proyecto recién creado no hace falta. Si el proyecto ya se usó:

```powershell
# Esquema
npx --yes supabase@2.122.1 db dump -f respaldo_schema.sql

# Datos
npx --yes supabase@2.122.1 db dump --data-only -f respaldo_datos.sql
```

Guarda esos archivos **fuera del repositorio** o en una carpeta ignorada. Pueden contener datos personales.

> `supabase db dump` puede requerir la contraseña de la base. No la escribas en el chat.

---

## 7. Aplicar las migraciones

### 7.1. Ensayo (si la versión lo soporta)

```powershell
npx --yes supabase@2.122.1 db push --dry-run
```

Revisa que aparezcan exactamente las 7 migraciones:

```
20261130120000_01_schema.sql
20261130120100_02_constraints_indexes.sql
20261130120200_03_auth_profiles.sql
20261130120300_04_rls_permissions.sql
20261130120400_05_initial_data.sql
20261201090000_06_recepcion_pedido.sql
20261201100000_07_fix_proteger_perfil.sql
```

### 7.2. Aplicación real

**Solo con autorización del profesor.**

```powershell
npx --yes supabase@2.122.1 db push
```

`db push` ejecuta las migraciones en orden y las registra en `supabase_migrations.schema_migrations`.

### 7.3. Qué hace cada migración

| Migración | Contenido | ¿Modifica datos? |
| --- | --- | --- |
| `01_schema` | Crea las 11 tablas. | No (solo estructura). |
| `02_constraints_indexes` | Únicos, índices y checks. | No. |
| `03_auth_profiles` | Funciones, triggers y reglas. | No. |
| `04_rls_permissions` | RLS, políticas y GRANT. | No. |
| `05_initial_data` | Empresa, plantas, máquinas, piezas y pedidos iniciales. | Sí (catálogo). |
| `06_recepcion_pedido` | Función `fn_confirmar_pedido` para aplicar stock y confirmar un pedido en una sola transacción. | No (solo define la función). |
| `07_fix_proteger_perfil` | Corrige `fn_proteger_perfil`: permite cambiar el propio nombre (antes lo bloqueaba por error). | No (solo reemplaza la función). |

`seed.sql` está vacío y `[db.seed] enabled = false`. **No se cargan usuarios ni datos demo** con `db push`.

---

## 8. Verificar después de aplicar

En el SQL Editor:

```sql
-- 1. Las 11 tablas
select tablename
  from pg_tables
 where schemaname = 'public'
 order by tablename;

-- 2. RLS y políticas
select c.relname as tabla,
       c.relrowsecurity as rls,
       count(p.polname) as politicas
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_policy p on p.polrelid = c.oid
 where n.nspname = 'public'
   and c.relkind = 'r'
 group by c.relname, c.relrowsecurity
 order by c.relname;

-- 3. Catálogo
select 'empresa' as t, count(*) from public.empresa
union all select 'plantas', count(*) from public.plantas
union all select 'maquinas', count(*) from public.maquinas
union all select 'piezas', count(*) from public.piezas
union all select 'pedidos', count(*) from public.pedidos
union all select 'pedido_items', count(*) from public.pedido_items;

-- 4. Historial
select version, name
  from supabase_migrations.schema_migrations
 order by version;
```

Resultados esperados: 11 tablas, RLS activo, 1/3/3/11/3/5 filas, 7 migraciones.

---

## 9. Usuarios de prueba (solo proyecto de pruebas)

> **Nunca en producción.** Estas cuentas son ficticias y existen para probar RLS.

### 9.1. Variables de entorno

En PowerShell, solo en tu terminal:

```powershell
$env:SUPABASE_URL="https://TU_REFERENCIA.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="tu_llave_service_role"
$env:TEST_USER_PASSWORD="una-clave-ficticia-de-8+"
```

- `SUPABASE_URL`: la URL del proyecto.
- `SUPABASE_SERVICE_ROLE_KEY`: se obtiene en Settings → API. **Omite RLS. No va en la app.**
- `TEST_USER_PASSWORD`: mínimo 8 caracteres (regla de `config.toml`).

### 9.2. Crear identidades

```powershell
node scripts/database/01_crear_usuarios_prueba.mjs
```

Crea, con la Admin API oficial:

| Correo | Rol esperado |
| --- | --- |
| `dueno.demo@example.test` | owner |
| `gerente.demo@example.test` | manager |
| `trabajador.demo@example.test` | worker |
| `trabajador2.demo@example.test` | worker |

El script **no imprime** contraseñas ni llaves. Si un usuario ya existe, lo informa y continúa.

### 9.3. Crear perfiles y datos demo

Abre `scripts/database/02_perfiles_y_datos_prueba.sql` y ejecútalo en el SQL Editor del **proyecto de pruebas**.

Crea:

- 4 perfiles enlazados por correo a `auth.users` (sin inventar UUID).
- 5 mermas.
- 2 mantenimientos.
- 1 pedido cancelado con su línea.

No guarda contraseñas ni PIN.

### 9.4. Ejecutar las pruebas

```powershell
psql "CADENA_DE_CONEXION" -v ON_ERROR_STOP=1 -f supabase/tests/01_esquema_test.sql
psql "CADENA_DE_CONEXION" -v ON_ERROR_STOP=1 -f supabase/tests/02_integridad_test.sql
psql "CADENA_DE_CONEXION" -v ON_ERROR_STOP=1 -f supabase/tests/03_rls_test.sql
```

La cadena de conexión se copia de Settings → Database → Connection string. **No la subas al repositorio.**

### 9.5. Limpiar

```sql
-- Ejecutar scripts/database/04_limpiar_datos_prueba.sql
```

Luego elimina las 4 cuentas demo desde Authentication → Users. El SQL no puede borrar `auth.users` directamente de forma segura.

---

## 10. Volver atrás (rollback)

Supabase CLI aplica migraciones **hacia adelante**; no genera automáticamente un “down” por cada migración. Opciones, de menor a mayor riesgo:

| Situación | Acción |
| --- | --- |
| Proyecto de pruebas recién creado, sin datos | Crear otro proyecto y volver a aplicar; es lo más limpio. |
| Proyecto con datos y hay respaldo | Restaurar `respaldo_schema.sql` y `respaldo_datos.sql`. |
| Se necesita deshacer una migración concreta | Escribir un SQL de reversión manual, revisarlo y ejecutarlo con autorización. **No** borrar filas del historial de migraciones a la ligera. |
| Producción | Restaurar respaldo verificado y documentar el incidente. |

Nunca uses `drop schema public cascade` en un proyecto con datos.

---

## 11. Seguridad operativa

| Regla | Motivo |
| --- | --- |
| `service_role` solo en scripts administrativos | Omite RLS. Si se filtra, se compromete todo. |
| Nunca subir `.env`, `.env.local` ni llaves | `.gitignore` ya los excluye. |
| Usar `.env.example` solo con nombres de variables | Sirve de plantilla sin secretos. |
| No pedir contraseñas por el chat | Quedan en el historial de la conversación. |
| No usar la llave `anon` para administrar usuarios | La Admin API exige `service_role`. |
| Revisar `git status` antes de cada commit | Evita subir archivos ajenos a la entrega. |
| Desactivar usuarios, no borrarlos | Conserva el historial y las llaves foráneas. |
| Respaldar antes de migrar en un proyecto usado | Las migraciones no se deshacen solas. |

---

## 12. Problemas comunes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `Cannot connect to the Docker daemon` | Docker no está encendido | Abrir Docker Desktop y repetir. |
| `Port 54322 is already in use` | Otro Supabase local corriendo | `npx supabase stop` o cambiar el puerto en `config.toml`. |
| `permission denied for table ...` | Falta GRANT o el rol no es el esperado | Revisar `04_rls_permissions.sql`; confirmar el rol. |
| `new row violates row-level security policy` | El `WITH CHECK` no se cumple | Revisar la política y los valores insertados. |
| `auth.uid()` devuelve `null` | Falta el JWT o las claims | En pruebas, configurar `request.jwt.claims`; en la app, iniciar sesión. |
| `La empresa ya tiene el máximo de 3 plantas` | Trigger de límite | Es el comportamiento esperado. |
| `Debe existir al menos una planta` | Trigger de mínimo | Es el comportamiento esperado. |
| `Ya existe una cuenta de dueño` | Índice único parcial | Solo puede haber un owner por empresa. |
| `FALTAN_USUARIOS_DE_PRUEBA` en la prueba 03 | No se ejecutó el script 02 | Crear usuarios y perfiles demo. |
| `db push` no muestra migraciones | Ya están aplicadas o el `link` es incorrecto | `migration list` y revisar el project ref. |

---

## 13. Lo que falta después de este despliegue

Este documento deja la base lista y probada. **No** conecta la app. Para eso falta, en otra etapa:

1. Decidir el flujo de autenticación (correo/contraseña y qué pasa con el PIN).
2. Agregar el cliente de Supabase a la app.
3. Traducir las operaciones de `AppContext.js` a consultas/transacciones.
4. Implementar la recepción de pedidos como una transacción atómica.
5. Migrar los datos existentes de SQLite/AsyncStorage, si el profesor lo pide.
6. Probar en dispositivo real.

Nada de eso se hace en esta entrega.
