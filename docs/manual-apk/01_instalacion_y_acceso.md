# Parte 1 — Instalación y acceso

Esta parte explica cómo instalar la app, cómo crear la primera cuenta de dueño y
cómo entrar según el tipo de usuario. También cubre el bloqueo de la terminal y
las reglas de intentos fallidos.

---

## 1. Antes de empezar

### 1.1. Qué necesitas

| Requisito | Detalle |
| --- | --- |
| Dispositivo | Teléfono o tablet Android con el APK de BoltStock Industrial instalado. |
| Espacio libre | Aproximadamente 90 MB para la instalación y los datos iniciales. |
| Conexión | Internet estable. La app consulta y guarda en Supabase. |
| Cuenta | Dueño o gerente: correo y contraseña. Trabajador: usuario y PIN. |
| APK | `BoltStock-Industrial-1.0.4.apk` (unos 83 MB). |

La app **no incluye credenciales de demostración**. La primera cuenta se crea
desde la propia aplicación y queda registrada en Supabase.

> **Nota:** no compartas contraseñas, PIN ni capturas del panel de Supabase. La
> app solo contiene la URL del proyecto y una clave pública; nunca una clave
> privada de administración.

### 1.2. Instalar por primera vez

1. Copia el APK al teléfono o ábrelo desde el enlace de descarga.
2. Toca el archivo `BoltStock-Industrial-1.0.4.apk`.
3. Si Android muestra un aviso de seguridad, permite la instalación desde esa
   fuente. Es normal al instalar un APK fuera de Play Store.
4. Toca **Instalar**.
5. Al terminar, toca **Abrir**.

### 1.3. Actualizar sin perder datos

La versión 1.0.4 está firmada con la misma clave que las versiones 1.0.1, 1.0.2
y 1.0.3. Por eso se instala **encima** de la versión existente.

1. Descarga el APK nuevo.
2. Ábrelo y toca **Actualizar**. No desinstales la versión anterior.
3. Espera a que Android reemplace la app.
4. Abre BoltStock. La sesión y la caché local se conservan.

> **Cuidado:** si desinstalas la app, se borra la caché local del teléfono. Los
> datos de Supabase y las cuentas siguen existiendo, pero tendrás que iniciar
> sesión de nuevo. No uses “Desinstalar” como forma de reiniciar la app.

Si Android responde **“Aplicación no instalada”** o **“Firma incompatible”**,
significa que el APK no es la misma firma que el instalado. En ese caso no
fuerces la instalación: pide el APK correcto. Desinstalar para “arreglarlo”
elimina la caché local.

---

## 2. Primer arranque

### 2.1. Si no existe ninguna cuenta

Cuando Supabase no tiene perfiles, la app muestra tres pestañas:

- **Crear cuenta**
- **Trabajador**
- **Dueño / Gerente**

La pestaña activa es **Crear cuenta**.

Completa:

| Campo | Qué escribir |
| --- | --- |
| **NOMBRE DEL DUEÑO** | Nombre real o de referencia. Mínimo 2 caracteres. |
| **CORREO ELECTRÓNICO** | Correo válido. Será el usuario para iniciar sesión como dueño. |
| **USUARIO** | Identificador corto, sin espacios. Se usa para mostrar el nombre de usuario y debe ser único. |
| **CONTRASEÑA** | Mínimo 8 caracteres. |

Recomendaciones para el usuario:

- entre 3 y 40 caracteres;
- minúsculas, números, punto (`.`), guion (`-`) o guion bajo (`_`);
- sin acentos, sin espacios y sin mayúsculas.

Toca **Crear cuenta del dueño**. Si todo es correcto:

1. se crea el usuario en Supabase Auth;
2. se crea su perfil con rol `owner`;
3. la app inicia sesión automáticamente;
4. aparece el panel **Inicio**.

> **Importante:** la primera cuenta siempre es el dueño. Si ya existe una cuenta,
> la pestaña **Crear cuenta** desaparece. Para crear otra cuenta de dueño hay que
> usar **Equipo → Zona de riesgo** (ver Parte 4).

### 2.2. Si ya existen cuentas

La app abre en la pestaña **Trabajador**. Las pestañas disponibles son:

- **Trabajador**
- **Dueño / Gerente**

No aparece **Crear cuenta**, porque el sistema ya tiene perfiles.

### 2.3. Después de un reinicio de accesos

Si el dueño usó **Eliminar dueño y reiniciar accesos**, Supabase queda sin
perfiles. La app vuelve a mostrar **Crear cuenta** y permite registrar un dueño
nuevo. El inventario, los pedidos, las mermas y los mantenimientos se conservan.

---

## 3. Iniciar sesión

### 3.1. Dueño o gerente

1. Toca la pestaña **Dueño / Gerente**.
2. Escribe el **CORREO ELECTRÓNICO** de la cuenta.
3. Escribe la **CONTRASEÑA**.
4. Usa **Ver** si necesitas mostrar la contraseña mientras la escribes.
5. Toca **Entrar**.

El dueño y el gerente usan **correo + contraseña**, no usuario + PIN. El usuario
corto sirve para identificar la cuenta dentro de la app, pero el acceso se hace
con el correo registrado en Supabase.

### 3.2. Trabajador

1. Deja activa la pestaña **Trabajador**.
2. Escribe el **USUARIO** asignado por el dueño o gerente.
3. Escribe el **PIN PERSONAL** de 4 a 6 dígitos.
4. Toca **Entrar**.

El PIN se verifica en el servidor. La app no guarda el PIN en texto plano ni lo
compara localmente.

### 3.3. Diferencias entre tipos de cuenta

| Tipo | Campo de acceso | Quién la crea | Dónde se guarda |
| --- | --- | --- | --- |
| Dueño | Correo + contraseña | Primera cuenta desde la app | Supabase Auth + `perfiles` |
| Gerente | Correo + contraseña | Solo el dueño, desde **Equipo** | Supabase Auth + `perfiles` |
| Trabajador | Usuario + PIN | Dueño o gerente, desde **Equipo** | Supabase Auth + `perfiles` + PIN cifrado en tabla privada |

---

## 4. Intentos fallidos y bloqueos

La app aplica dos protecciones distintas:

### 4.1. Bloqueo local de la pantalla de acceso

- Después de **3 intentos fallidos**, la pantalla se bloquea **30 segundos**.
- El botón muestra una cuenta regresiva: **Bloqueado (30 s)**.
- Al terminar, puedes volver a intentar.
- El contador es local de esa pantalla; no cambia la contraseña ni el PIN.

### 4.2. Bloqueo del PIN de trabajador en el servidor

- El servidor permite **5 intentos fallidos**.
- Al quinto, bloquea el acceso del trabajador durante **5 minutos**.
- El mensaje indica cuántos segundos faltan.
- Al iniciar sesión correctamente, el contador se reinicia.

### 4.3. Límites de Supabase

Supabase también puede limitar intentos repetidos de correo/contraseña. Si
aparece un mensaje de “demasiados intentos”, espera unos minutos antes de
volver a probar.

> **Cuidado:** no intentes adivinar contraseñas o PIN de otras personas. Los
> bloqueos son acumulativos y pueden dejar la cuenta sin acceso temporal.

---

## 5. Bloquear la sesión

La app no tiene un botón llamado “Cerrar sesión” en el panel principal. El
equivalente es **Bloquear**.

Puedes bloquear desde:

- el botón **Bloquear** de la cabecera superior;
- el botón **🔒 Bloquear Terminal / Cerrar Sesión** dentro de **Empresa y
  Plantas**.

Al bloquear:

1. se cierra la sesión de Supabase;
2. se limpia el usuario actual en memoria;
3. la app vuelve a la pantalla de acceso;
4. **no** se borran inventario, pedidos, mermas, mantenimientos ni costos.

Para volver a entrar, usa correo + contraseña o usuario + PIN según
corresponda.

> **Nota:** si la sesión se restauró automáticamente al abrir la app, significa
> que Supabase conservó la sesión en el dispositivo. Bloquear es la forma
> correcta de dejarlo cerrado.

---

## 6. Sesión persistente y reinstalación

- Al abrir la app con una sesión válida, entra directo al panel **Inicio**.
- Al bloquear, la sesión se cierra y hay que autenticarse de nuevo.
- Si el teléfono se queda sin internet, la sesión puede fallar al restaurarse.
  Vuelve a intentar cuando haya conexión.
- Si reinstalas el APK, la caché local se pierde, pero la cuenta y los datos en
  Supabase permanecen. Inicia sesión con las mismas credenciales.

---

## 7. Cambio de contraseña del dueño

En esta versión, la pantalla **Credenciales del dueño** pertenece al modo local
del prototipo. Con Supabase, el acceso del dueño se autentica contra Supabase
Auth y esa pantalla no cambia la contraseña remota.

Para cambiar la contraseña del dueño en la nube:

1. entra al panel de Supabase del proyecto;
2. abre **Authentication → Users**;
3. localiza el correo del dueño;
4. usa la opción de restablecer contraseña o envía un correo de recuperación.

> **Limitación conocida:** la app no tiene “olvidé mi contraseña” ni
> autoservicio de recuperación. Si el dueño pierde su contraseña y no tiene
> acceso al correo, hay que recuperar la cuenta desde Supabase o crear un dueño
> nuevo con **Zona de riesgo** (lo que elimina todas las cuentas del equipo).

---

## 8. Lista de comprobación del primer día

- [ ] El APK se instaló como actualización, sin desinstalar.
- [ ] Se creó la cuenta del dueño con correo y contraseña de 8+ caracteres.
- [ ] La app muestra el panel **Inicio** y la planta activa.
- [ ] El dueño puede ver la pestaña **Costos**.
- [ ] Se creó al menos una cuenta de trabajador con PIN.
- [ ] El trabajador puede entrar con usuario + PIN.
- [ ] El trabajador **no** ve la pestaña **Costos**.
- [ ] Se registró una prueba de pedido, merma y mantenimiento.
- [ ] Los cambios aparecen al bloquear y volver a iniciar sesión.
