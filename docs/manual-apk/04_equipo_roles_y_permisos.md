# Parte 4 — Equipo, roles y permisos

Esta parte explica los tres roles de la aplicación, cómo se crean y eliminan las
cuentas, cómo funcionan los PIN y qué ocurre al reiniciar todos los accesos.

---

## 1. Los tres roles

| Rol | Nombre en la app | Tipo de acceso | Alcance |
| --- | --- | --- | --- |
| `owner` | **Dueño** | Correo + contraseña | Todo: operación, costos, empresa, equipo y reinicio de accesos. |
| `manager` | **Gerente** | Correo + contraseña | Operación, costos, empresa y trabajadores. No crea gerentes ni reinicia accesos. |
| `worker` | **Trabajador** | Usuario + PIN | Operación e inventario. No ve costos ni administra el equipo. |

El rol se guarda en la tabla `perfiles` de Supabase y lo asigna el servidor. El
usuario no puede cambiarlo desde la app.

---

## 2. Matriz de permisos funcionales

Leyenda: ✅ puede; ⚠️ puede con restricción; ❌ no puede.

| Acción | Dueño | Gerente | Trabajador |
| --- | --- | --- | --- |
| Ver Inicio | ✅ | ✅ | ✅ |
| Consultar stock | ✅ | ✅ | ✅ |
| Registrar merma | ✅ | ✅ | ✅ |
| Registrar mantenimiento | ✅ | ✅ | ✅ |
| Crear pedidos | ✅ | ✅ | ✅ |
| Recibir pedidos | ✅ | ✅ | ✅ |
| Cancelar pedidos | ✅ | ✅ | ✅ |
| Ver pestaña **Costos** | ✅ | ✅ | ❌ |
| Editar costos | ✅ | ✅ | ❌ |
| Ver **Empresa y Plantas** | ✅ | ✅ | ✅ |
| Editar empresa | ✅ | ✅ | ❌ |
| Agregar/editar/eliminar plantas | ✅ | ✅ | ❌ |
| Seleccionar planta activa | ✅ | ✅ | ✅ |
| Abrir **Equipo** | ✅ | ✅ | ❌ |
| Crear trabajadores | ✅ | ✅ | ❌ |
| Crear gerentes | ✅ | ❌ | ❌ |
| Eliminar trabajadores | ✅ | ✅ | ❌ |
| Eliminar gerentes | ✅ | ❌ | ❌ |
| Eliminar al dueño | ⚠️ solo con **Zona de riesgo** | ❌ | ❌ |
| Reiniciar todos los accesos | ✅ | ❌ | ❌ |
| Cambiar contraseña del dueño en Supabase | ❌ desde la app | ❌ | ❌ |

> **Nota:** “Seleccionar planta activa” cambia la planta que usa esa terminal.
> No cambia la empresa ni el resto de la configuración.

---

## 3. Tipos de cuenta en detalle

### 3.1. Dueño

- Es la primera cuenta creada en una instalación vacía.
- Se crea con **nombre, correo, usuario y contraseña**.
- Su correo se usa para entrar en la pestaña **Dueño / Gerente**.
- Puede crear gerentes y trabajadores.
- Es el único que ve **Zona de riesgo**.
- No aparece el botón **Eliminar** junto a su nombre en la lista del equipo.

### 3.2. Gerente

- Lo crea **solo el dueño**.
- Se crea con **nombre, usuario, correo y contraseña**.
- Entra por **Dueño / Gerente** con correo + contraseña.
- Puede crear y eliminar trabajadores.
- Puede editar empresa, plantas y costos.
- **No** puede crear otros gerentes.
- **No** puede eliminar a otro gerente ni al dueño.
- **No** ve **Zona de riesgo**.

### 3.3. Trabajador

- Lo crea el dueño o un gerente.
- Se crea con **nombre, usuario único y PIN de 4 a 6 dígitos**.
- Entra por la pestaña **Trabajador** con usuario + PIN.
- Puede operar inventario, pedidos, mermas y mantenimientos.
- **No** ve la pestaña **Costos**.
- **No** puede abrir **Equipo**.
- **No** puede editar empresa ni plantas.
- No recibe correo real: el servidor le asigna un correo interno para Auth.

---

## 4. Crear una cuenta de trabajador

### 4.1. Requisitos

- Estar autenticado como **dueño** o **gerente**.
- Tener el nombre y un usuario único.
- Definir un PIN de 4 a 6 dígitos.

### 4.2. Pasos

1. En **Inicio**, toca **Administrar equipo**.
2. En **Nueva cuenta**, elige **Trabajador · usuario y PIN**.
3. Escribe el **NOMBRE**.
4. Escribe el **USUARIO ÚNICO**.
5. Escribe el **PIN PERSONAL**.
6. Toca **Crear acceso**.

### 4.3. Reglas del usuario

En modo Supabase, el servidor exige:

- entre 3 y 40 caracteres;
- minúsculas, números, punto (`.`), guion (`-`) o guion bajo (`_`);
- sin espacios, sin acentos y sin mayúsculas;
- que no exista en otra cuenta.

La app puede mostrar el mensaje del servidor si el usuario no cumple.

### 4.4. Reglas del PIN

- La interfaz acepta de **4 a 6 dígitos**.
- Solo números.
- Se guarda como hash en una tabla privada; no se muestra ni se puede leer
  desde la app.
- No hay “ver PIN” ni “recordar PIN”.

### 4.5. Qué ocurre al crear

- Se crea el usuario en Supabase Auth con un correo interno.
- Se crea el perfil con rol `worker`.
- Se guarda el hash del PIN.
- La cuenta queda asignada a la planta del usuario que la crea.
- Aparece en **CUENTAS REGISTRADAS**.
- El trabajador ya puede entrar desde cualquier dispositivo.

> **Nota:** el correo interno del trabajador no es una bandeja real. No intentes
> iniciar sesión con él en la pestaña **Dueño / Gerente**; el trabajador usa
> usuario + PIN.

---

## 5. Crear una cuenta de gerente

### 5.1. Requisitos

- Estar autenticado como **dueño**.
- Tener un correo válido que no esté registrado.
- Definir una contraseña de 8 caracteres como mínimo.

### 5.2. Pasos

1. Abre **Administrar equipo**.
2. Elige **Gerente · usuario y contraseña**.
3. Escribe el **NOMBRE**.
4. Escribe el **USUARIO ÚNICO**.
5. Escribe el **CORREO DEL GERENTE**.
6. Escribe la **CONTRASEÑA**.
7. Toca **Crear acceso**.

### 5.3. Qué ocurre

- Se crea el usuario en Supabase Auth con el correo indicado.
- Se crea el perfil con rol `manager`.
- El gerente puede entrar de inmediato con correo + contraseña.
- Queda asignado a la planta del dueño que lo creó.

> **Cuidado:** el correo y la contraseña del gerente los define el dueño. La app
> no envía un correo de invitación ni permite que el gerente cambie su
> contraseña. Si se pierde, el dueño debe eliminar y volver a crear la cuenta.

---

## 6. Ver y eliminar cuentas

### 6.1. Lista de cuentas

En **CUENTAS REGISTRADAS (n)** aparecen:

- **Dueño · usuario**;
- **Gerente · usuario**;
- **Trabajador · usuario**.

El dueño no tiene botón **Eliminar**.

### 6.2. Eliminar un trabajador

1. Toca **Eliminar** junto al trabajador.
2. Confirma con **Eliminar**.

Puede hacerlo el dueño o cualquier gerente.

### 6.3. Eliminar un gerente

1. Toca **Eliminar** junto al gerente.
2. Confirma.

Solo puede hacerlo el dueño. Un gerente recibe un error si lo intenta.

### 6.4. Qué ocurre al eliminar

- se borra el perfil;
- se borra el usuario de Auth;
- la persona pierde el acceso de inmediato;
- si tenía una sesión abierta en otro dispositivo, sus operaciones empiezan a
  fallar cuando el servidor valida el perfil;
- el historial de mermas y mantenimientos **se conserva**;
- en los registros históricos, el autor puede aparecer como **Usuario** cuando
  la cuenta ya no existe.

> **Cuidado:** eliminar una cuenta no elimina el inventario ni los pedidos. Solo
> elimina el acceso.

### 6.5. No puedes eliminarte a ti mismo

La función de eliminación rechaza borrar la propia cuenta desde **Equipo**:

> **No puedes eliminar tu propia cuenta desde aquí.**

El dueño que quiera borrar su propia cuenta debe usar **Zona de riesgo**.

---

## 7. Reiniciar todos los accesos (Zona de riesgo)

### 7.1. Qué es

Es la función que elimina **todas las cuentas de la empresa** para poder crear un
dueño nuevo desde cero, sin borrar la operación.

- Disponible solo para el **dueño**.
- Disponible solo en **modo nube** (Supabase).
- Se encuentra en **Equipo → Zona de riesgo**.

### 7.2. Qué se elimina

- la cuenta del dueño;
- todas las cuentas de gerentes;
- todas las cuentas de trabajadores;
- los perfiles;
- los PIN y sus hashes;
- las sesiones asociadas.

### 7.3. Qué se conserva

- empresa;
- plantas;
- máquinas y piezas;
- stock;
- costos;
- pedidos e ítems;
- mermas;
- mantenimientos.

Los registros históricos quedan sin autor y la app los muestra como **Usuario**.

### 7.4. Pasos

1. Abre **Administrar equipo**.
2. Baja hasta **Zona de riesgo**.
3. Toca **Eliminar dueño y reiniciar accesos**.
4. Lee el primer aviso y toca **Continuar**.
5. Lee la confirmación definitiva y toca **Sí, reiniciar**.
6. La app cierra la sesión y vuelve a **Crear cuenta**.
7. Crea el nuevo dueño con nombre, correo, usuario y contraseña.

### 7.5. Después del reinicio

- `fn_hay_perfiles` vuelve a `false`;
- no queda ninguna cuenta;
- el primer registro nuevo será `owner`;
- los datos operativos siguen ahí;
- los demás dispositivos deben volver a iniciar sesión con la cuenta nueva.

> **Cuidado:** esta acción es irreversible desde la app. No hay “deshacer”. Si
> necesitas conservar una cuenta, no la incluyas en el reinicio: no es posible
> elegir cuáles se borran, se borran todas.

---

## 8. PIN olvidado o contraseña olvidada

### 8.1. Trabajador olvidó su PIN

No existe un botón de “restablecer PIN”. El procedimiento es:

1. el dueño o gerente elimina la cuenta del trabajador;
2. crea una cuenta nueva con el mismo usuario u otro;
3. asigna un PIN nuevo;
4. el trabajador entra con el PIN nuevo.

El historial anterior se conserva, pero el autor puede mostrarse como
**Usuario**.

### 8.2. Gerente olvidó su contraseña

1. el dueño elimina la cuenta del gerente;
2. el dueño crea una cuenta nueva con el correo y la contraseña que prefiera.

No hay recuperación automática desde la app.

### 8.3. Dueño olvidó su contraseña

Opciones:

1. recuperarla desde el panel de Supabase (Authentication → Users);
2. si no es posible, usar **Zona de riesgo** para borrar todas las cuentas y
   crear un dueño nuevo. Esto elimina también a todo el equipo.

> **Cuidado:** el dueño debe guardar su contraseña en un gestor de contraseñas.
> Perderla sin acceso al correo puede obligar a reiniciar todos los accesos.

---

## 9. Cómo comprobar las cuentas en Supabase

Para el administrador técnico:

1. Abre el panel del proyecto en Supabase.
2. Entra a **Authentication → Users**:
   - dueño y gerentes aparecen con su correo real;
   - los trabajadores aparecen con un correo interno generado por el sistema.
3. Entra a **Table Editor → `perfiles`**:
   - `id` coincide con el usuario de Auth;
   - `rol` es `owner`, `manager` o `worker`;
   - `nombre_usuario` es el usuario corto;
   - `activo` debe ser `true`.
4. La tabla `credenciales_trabajador` no es accesible para usuarios normales.
   Solo guarda el hash del PIN y el estado de bloqueo.

Nunca copies ni publiques:

- contraseñas;
- PIN;
- claves `service_role`;
- cadenas de conexión;
- tokens de acceso.

---

## 10. Buenas prácticas de administración

- Crea una cuenta por persona; no compartas usuarios ni PIN.
- Usa nombres reconocibles: `juan.perez`, `almacen1`, `supervisor.turno2`.
- No uses el usuario del dueño para tareas de trabajador.
- Revisa **CUENTAS REGISTRADAS** cada mes.
- Elimina de inmediato las cuentas de personas que ya no trabajan.
- No des permisos de gerente si solo se necesita operar.
- Guarda la contraseña del dueño en un lugar seguro.
- Antes de usar **Zona de riesgo**, confirma que no necesitas las cuentas
  actuales y avisa al equipo.
