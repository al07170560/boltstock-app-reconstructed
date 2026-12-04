# Parte 5 — Sincronización, seguridad y límites

Esta parte explica dónde viven los datos, cuándo se sincronizan, qué protecciones
tiene la información y qué no debe esperarse de esta versión.

---

## 1. Modelo mental: la nube manda

```text
┌──────────────────────┐        HTTPS        ┌──────────────────────┐
│  APK BoltStock       │ ◄─────────────────► │  Supabase            │
│  Android             │                     │  Auth + PostgreSQL   │
│                      │                     │  + Realtime          │
│  Caché SQLite local  │                     │  Fuente de verdad    │
└──────────────────────┘                     └──────────────────────┘
```

- **Supabase** guarda las cuentas, el catálogo, las operaciones y los costos.
- **La app** mantiene una copia local en SQLite para arrancar y mostrar datos
  rápido.
- Al iniciar sesión, la app descarga el estado actual de Supabase.
- Al registrar una operación, la app escribe primero en Supabase y luego
  actualiza la copia local.
- Si otro dispositivo cambia algo, **Realtime** avisa a la app y esta recarga.

> **Regla práctica:** si el dato no está en Supabase, no existe para el resto del
> equipo. La copia local no reemplaza a la nube.

---

## 2. Qué se guarda y dónde

| Dato | Dónde vive | Observaciones |
| --- | --- | --- |
| Cuentas de dueño/gerente | Supabase Auth + `perfiles` | Correo real y contraseña gestionada por Auth. |
| Cuentas de trabajador | Supabase Auth + `perfiles` | Correo interno generado; acceso con usuario + PIN. |
| PIN | `credenciales_trabajador` | Solo hash; tabla privada sin acceso para usuarios normales. |
| Empresa | `empresa` | Una empresa por proyecto. |
| Plantas | `plantas` | Máximo 3 por empresa. |
| Máquinas | `maquinas` | Catálogo de equipos. |
| Piezas y stock | `piezas` | SKU, nombre, stock, mínimo, unidad, tamaño. |
| Costos de piezas | `costos_piezas` | Costo unitario por pieza. |
| Costos de máquinas | `costos_maquinas` | Costo por hora detenida. |
| Pedidos | `pedidos` + `pedido_items` | Estado, proveedor, fechas, líneas. |
| Mermas | `mermas` | Categoría, cantidad, causa, autor. |
| Mantenimientos | `mantenimientos` | Horas, piezas, causa, autor. |
| Sesión | Almacenamiento local de la app | Se restaura al abrir; se borra al bloquear. |

---

## 3. Cuándo se sincroniza

### 3.1. Al abrir la app

Si hay una sesión guardada:

1. la app valida la sesión con Supabase;
2. lee el perfil y comprueba que esté activo;
3. descarga empresa, plantas, máquinas, piezas y costos;
4. descarga pedidos, mermas, mantenimientos y equipo;
5. actualiza la caché local;
6. muestra el panel.

Si la sesión no es válida o el perfil está inactivo, vuelve al acceso.

### 3.2. Al iniciar sesión

Se repite la carga completa. Por eso, después de bloquear y volver a entrar, ves
los cambios hechos desde otros dispositivos.

### 3.3. Al registrar una operación

La app escribe en Supabase en el momento. No espera a un “guardar” posterior.

| Acción | Escritura en Supabase |
| --- | --- |
| Crear pedido | Inserta en `pedidos` y `pedido_items`. |
| Recibir pedido | Ejecuta `fn_confirmar_pedido`: suma stock y marca **Confirmado** en una transacción. |
| Cancelar pedido | Actualiza `pedidos.estado` a **Cancelado**. |
| Registrar merma | Inserta en `mermas` con el autor de la sesión. |
| Registrar mantenimiento | Inserta en `mantenimientos`; si hay reemplazo, actualiza `piezas.stock`. |
| Guardar costo | Inserta o actualiza en `costos_piezas` / `costos_maquinas`; si se borra el campo, elimina la fila. |
| Editar empresa | Actualiza `empresa`. |
| Crear/editar/eliminar planta | Inserta, actualiza o elimina en `plantas`. |
| Crear cuenta | Llama a la función `crear-miembro`; crea Auth + perfil + PIN. |
| Eliminar cuenta | Llama a `eliminar-miembro`; borra perfil y usuario de Auth. |
| Reiniciar accesos | Ejecuta `fn_reiniciar_accesos`; borra todas las cuentas de la empresa. |

### 3.4. Por Realtime

La app escucha cambios de la base de datos. Cuando otro dispositivo modifica
algo:

1. Supabase envía el evento;
2. la app espera unos 800 ms para agrupar cambios;
3. recarga el estado;
4. actualiza las pantallas.

No hay un botón **Sincronizar** en la interfaz. Si un cambio no aparece, espera
unos segundos, cambia de pestaña o bloquea y vuelve a entrar.

### 3.5. Al cerrar sesión

- se cierra la sesión de Supabase;
- se limpia el usuario actual;
- la caché local permanece;
- los datos de la nube no se borran.

---

## 4. Comportamiento sin internet

### 4.1. Lo que funciona

- La app puede abrir y mostrar la caché local si ya había cargado datos.
- La navegación entre pantallas y la consulta de esa copia siguen funcionando.

### 4.2. Lo que no funciona

- Iniciar sesión por primera vez.
- Restaurar la sesión si Supabase no responde.
- Crear, recibir o cancelar pedidos.
- Registrar mermas o mantenimientos.
- Guardar costos.
- Crear o eliminar cuentas.
- Cambiar empresa o plantas.

### 4.3. No hay cola de reintentos

La app **no** guarda operaciones pendientes para enviarlas después. Si una
operación falla por falta de red, no se sincroniza automáticamente al recuperar
la conexión.

Además:

- al clasificar una pieza, si falla la nube, la app avisa que el cambio quedó
  solo en el dispositivo;
- al guardar un costo, si falla la nube, la app avisa que el costo quedó solo en
  el dispositivo.

Esos cambios locales pueden perderse o sobrescribirse en la siguiente carga
desde Supabase.

> **Cuidado:** no operes la app sin internet. La caché sirve para consultar, no
> para trabajar de forma segura. Para la demostración y el uso real, asegura
> conexión estable.

---

## 5. Varios dispositivos y concurrencia

### 5.1. Lo que sí es seguro

- La recepción de pedidos es transaccional e idempotente: no suma stock dos
  veces aunque se reintente.
- Los cambios de una persona aparecen en los demás dispositivos.
- Cada operación queda asociada a la empresa del perfil.

### 5.2. Lo que puede pasar

- **Última escritura gana:** si dos personas editan el mismo dato casi al mismo
  tiempo, prevalece la última escritura que llegue.
- **Stock por mantenimiento:** el descuento se calcula en el dispositivo y se
  escribe como valor final. Si dos mantenimientos de la misma pieza se registran
  exactamente a la vez, uno puede sobrescribir el stock del otro.
- **Cambios locales sin red:** pueden quedar solo en un dispositivo y perderse
  en la siguiente recarga.

Para evitar conflictos:

- una persona por operación;
- confirmar pedidos una sola vez;
- no registrar mantenimientos simultáneos de la misma pieza;
- trabajar con conexión.

---

## 6. Seguridad

### 6.1. Claves

- El APK incluye solo la **URL del proyecto** y una **clave pública**
  (`publishable`/anon).
- La clave `service_role` **no** está en la app.
- Las funciones administrativas viven en el servidor y validan la sesión.
- El reinicio de accesos se ejecuta con una función `SECURITY DEFINER` que
  comprueba que quien llama sea el dueño.

### 6.2. Row Level Security

Supabase aplica RLS por fila. En términos simples:

- un usuario solo ve datos de su empresa;
- un trabajador no puede leer costos;
- un trabajador solo puede insertar mermas y mantenimientos a su propio nombre;
- un trabajador solo puede actualizar el stock de las piezas, no su nombre,
  costo ni catálogo;
- un gerente no puede administrar gerentes ni al dueño;
- solo el dueño puede reiniciar accesos.

La seguridad no depende de que un botón esté oculto: aunque alguien intente
llamar a la API directamente, las políticas y funciones del servidor lo impiden.

### 6.3. PIN

- El PIN se verifica en el servidor.
- Se guarda como hash con sal.
- La tabla de credenciales no tiene políticas para usuarios normales.
- El servidor bloquea tras 5 intentos durante 5 minutos.
- La app no permite leer el PIN ni recuperarlo.

### 6.4. Contraseñas

- Las contraseñas de dueño y gerente las gestiona Supabase Auth.
- No se guardan en texto plano en la app.
- No se muestran en la lista de equipo.
- No se comparten por chat ni se incluyen en capturas.

### 6.5. Recomendaciones

- Usa contraseñas largas y únicas para el dueño.
- No reutilices la contraseña del correo.
- No compartas la cuenta del dueño.
- Revisa el equipo periódicamente.
- Bloquea la terminal al terminar.
- No publiques capturas con correos, tokens o claves.
- Guarda una copia de la contraseña del dueño en un gestor seguro.

---

## 7. Alcance por empresa y por planta

### 7.1. Una empresa

La app está diseñada para **una empresa** por proyecto. La pantalla **Empresa**
muestra “EMPRESA CONFIGURADA (1 EMPRESA)”.

### 7.2. Hasta tres plantas

- máximo 3 plantas;
- cada planta tiene nombre, código y terminal;
- los pedidos se crean con la planta seleccionada;
- las cuentas nuevas se asignan a la planta de quien las crea.

### 7.3. El inventario no se filtra por planta

En esta versión, la app carga el catálogo completo de la empresa. La planta
activa identifica la terminal y se usa al crear pedidos, pero **el stock que se
muestra no se separa por planta**. El aislamiento de seguridad es por empresa,
no por planta.

> **Nota:** si necesitas inventarios separados por planta, eso requiere un cambio
> de producto, no solo cambiar la planta activa.

---

## 8. Límites conocidos

| Límite | Efecto | Alternativa |
| --- | --- | --- |
| Sin cola offline | Las operaciones fallan sin internet. | Trabajar con conexión estable. |
| Sin edición de historial | Mermas, mantenimientos y pedidos no se editan ni eliminan. | Corregir desde Supabase con apoyo técnico. |
| Sin ajuste manual de stock | No hay botón para sumar/restar stock. | Usar recepción o mantenimiento. |
| Sin CRUD de catálogo | No se crean máquinas/piezas desde la app. | Administrar el catálogo en Supabase. |
| Una pieza por orden | El formulario captura una sola línea. | Crear una orden por SKU. |
| Sin moneda | Los costos son números locales. | Definir la moneda en el proceso interno. |
| Sin reportes | No hay PDF, Excel ni exportación. | Consultar Supabase o usar herramientas externas. |
| Sin notificaciones | No hay avisos push de stock crítico. | Revisar Inicio periódicamente. |
| Sin recuperación de PIN | No hay “olvidé mi PIN”. | Eliminar y recrear la cuenta. |
| Sin cambio de contraseña cloud | La pantalla de credenciales es del modo local. | Cambiar en Supabase Auth. |
| Inventario no filtrado por planta | Se muestra el catálogo completo de la empresa. | No usar plantas como almacenes separados. |
| Última escritura gana | Posibles conflictos en ediciones simultáneas. | Evitar operaciones concurrentes sobre el mismo dato. |

---

## 9. Verificación técnica de que todo quedó en Supabase

Checklist para el administrador:

1. **Cuenta de dueño**
   - Authentication → Users: aparece el correo.
   - `perfiles`: fila con rol `owner`, `activo = true`.
2. **Cuenta de trabajador**
   - Authentication → Users: aparece el correo interno.
   - `perfiles`: fila con rol `worker`.
   - `credenciales_trabajador`: fila con `pin_hash` (no legible).
3. **Pedido**
   - `pedidos`: fila con estado **En proceso**.
   - `pedido_items`: línea con SKU y cantidad.
4. **Recepción**
   - `pedidos.estado` = **Confirmado**.
   - `pedidos.fecha_recepcion` con fecha.
   - `piezas.stock` incrementado.
5. **Merma**
   - `mermas`: fila con categoría, cantidad, causa y `registrado_por`.
   - El stock **no** cambió.
6. **Mantenimiento**
   - `mantenimientos`: fila con horas, causa y autor.
   - Si hubo reemplazo, `piezas.stock` disminuyó.
7. **Costo**
   - `costos_piezas` o `costos_maquinas`: fila con el valor capturado.
8. **Reinicio de accesos**
   - `perfiles` queda vacío.
   - Las tablas operativas conservan sus filas.
   - `fn_hay_perfiles` devuelve `false`.

No ejecutes consultas destructivas para “probar”. Usa datos de prueba y elimina
solo lo que hayas creado tú.

---

## 10. Respaldo y continuidad

- La app no tiene botón de respaldo.
- Supabase es la fuente de verdad; los respaldos dependen del plan y la
  configuración del proyecto.
- Antes de un cambio grande, el administrador debe exportar las tablas o crear un
  respaldo desde Supabase.
- El APK y las migraciones versionadas forman parte del respaldo del proyecto.
- No guardes respaldos con contraseñas, PIN ni claves privadas en lugares
  públicos.

---

## 11. Resumen de una frase

**La app es un cliente de operación en tiempo real sobre Supabase: necesita
internet, respeta roles por RLS y no sustituye un ERP, un sistema de inventario
por almacenes ni una herramienta de reportes.**
