# Parte 6 — Problemas frecuentes y glosario

Esta parte reúne los mensajes y situaciones más comunes, su causa probable y la
solución recomendada. También incluye un glosario y una lista de datos que debes
recopilar antes de pedir soporte.

---

## 1. Instalación y actualización

### 1.1. “Aplicación no instalada”

**Causa:** el APK no tiene la misma firma que la versión instalada, está
corrupto o Android bloqueó la instalación.

**Solución:**

1. Verifica que sea el APK 1.0.4 correcto.
2. Vuelve a descargarlo.
3. No desinstales la versión anterior.
4. Si el problema continúa, pide el APK con la firma correcta.

### 1.2. “Firma incompatible” o “Ya existe un paquete con el mismo nombre”

**Causa:** el APK nuevo se firmó con otra clave.

**Solución:** usa el APK firmado con la misma clave que la versión instalada. No
fuerces la desinstalación si necesitas conservar la caché local.

### 1.3. Play Protect bloquea la instalación

**Causa:** es un APK fuera de Play Store.

**Solución:** permite la instalación desde esa fuente y verifica el origen del
archivo. Si el teléfono es corporativo, puede requerir autorización del
administrador.

### 1.4. La app se instaló, pero no abre

**Causa:** instalación incompleta, poca memoria o error de arranque.

**Solución:**

1. Reinicia el teléfono.
2. Libera espacio.
3. Vuelve a abrir.
4. Si persiste, reinstala el APK correcto (la caché local se pierde; la nube no).

---

## 2. Acceso y contraseñas

### 2.1. No aparece la pestaña “Crear cuenta”

**Causa:** ya existen perfiles en Supabase. La app solo muestra **Crear cuenta**
cuando no hay ninguna cuenta.

**Solución:**

- si eres dueño o gerente, entra con **Dueño / Gerente** y correo + contraseña;
- si eres trabajador, entra con **Trabajador** y usuario + PIN;
- si necesitas crear un dueño nuevo, usa **Equipo → Zona de riesgo** (solo el
  dueño actual).

### 2.2. “Correo o contraseña incorrectos”

**Causa:** el correo no existe, la contraseña es incorrecta o se está usando el
usuario corto en lugar del correo.

**Solución:**

1. Confirma que estás en la pestaña **Dueño / Gerente**.
2. Escribe el correo completo, no el usuario.
3. Revisa mayúsculas y espacios.
4. Usa **Ver** para comprobar la contraseña.
5. Si persiste, recupera la contraseña desde Supabase.

### 2.3. “Usuario o PIN incorrecto”

**Causa:** el usuario no existe, el PIN es incorrecto o la cuenta no es de tipo
trabajador.

**Solución:**

1. Confirma que estás en la pestaña **Trabajador**.
2. Revisa el usuario asignado.
3. Verifica el PIN con la persona que creó la cuenta.
4. Si se perdió, elimina y recrea la cuenta.

### 2.4. “Demasiados intentos fallidos. Espera X s.”

**Causa:** bloqueo del servidor tras 5 intentos fallidos de PIN.

**Solución:** espera el tiempo indicado (5 minutos) y vuelve a intentar. No
sigas probando, porque el bloqueo se extiende.

### 2.5. “Acceso bloqueado temporalmente (30 s)”

**Causa:** 3 intentos fallidos en la pantalla de acceso.

**Solución:** espera 30 segundos. El contador se muestra en el botón.

### 2.6. “Tu cuenta no tiene un perfil activo en Supabase”

**Causa:** el usuario existe en Auth, pero su perfil fue eliminado, está
inactivo o pertenece a otra empresa.

**Solución:**

- si la cuenta fue eliminada, hay que crearla de nuevo;
- si el perfil está inactivo, reactívalo desde Supabase;
- si ocurre después de **Zona de riesgo**, inicia sesión con la cuenta nueva.

### 2.7. “La sesión expiró. Vuelve a iniciar sesión.”

**Causa:** el token de Supabase ya no es válido.

**Solución:** bloquea la terminal y vuelve a entrar.

### 2.8. El dueño olvidó su contraseña

**Solución:**

1. intenta recuperarla desde Supabase Auth;
2. si no es posible, usa **Zona de riesgo** para crear un dueño nuevo (esto
   elimina todas las cuentas del equipo).

---

## 3. Cuentas y equipo

### 3.1. “Ese usuario ya está en uso”

**Causa:** el usuario corto ya pertenece a otra cuenta.

**Solución:** elige otro usuario. Debe ser único.

### 3.2. “Ese correo ya tiene una cuenta”

**Causa:** el correo ya está registrado en Supabase Auth.

**Solución:** usa otro correo o recupera la cuenta existente.

### 3.3. “Un gerente solo puede crear cuentas de trabajador”

**Causa:** un gerente intentó crear otro gerente.

**Solución:** pide al dueño que cree la cuenta de gerente.

### 3.4. “Un gerente solo puede eliminar trabajadores”

**Causa:** un gerente intentó eliminar a otro gerente o al dueño.

**Solución:** solo el dueño puede eliminar gerentes. Para el dueño, usa **Zona
de riesgo**.

### 3.5. “No puedes eliminar tu propia cuenta desde aquí”

**Causa:** intentaste eliminarte desde **Equipo**.

**Solución:** si eres dueño y quieres borrar tu cuenta, usa **Zona de riesgo**.
Un gerente no puede eliminar su propia cuenta; pide al dueño que lo haga.

### 3.6. “No se puede eliminar a la cuenta dueña”

**Causa:** se intentó eliminar al dueño desde la lista del equipo.

**Solución:** usa **Zona de riesgo**. La lista normal no permite borrar al dueño.

### 3.7. El trabajador no puede entrar después de crearlo

**Causas posibles:**

- usuario mal escrito;
- PIN incorrecto;
- cuenta creada en otra empresa;
- cuenta eliminada;
- bloqueo por intentos.

**Solución:** revisa la lista de **CUENTAS REGISTRADAS**, confirma el usuario y
recrea la cuenta si es necesario.

### 3.8. El gerente no puede entrar

**Causas posibles:**

- está usando el usuario corto en lugar del correo;
- la contraseña se escribió mal;
- la cuenta fue eliminada;
- el correo no está confirmado (poco frecuente, porque las cuentas se crean
  confirmadas).

**Solución:** entra con el correo exacto y la contraseña definida por el dueño.

---

## 4. Pedidos

### 4.1. No se puede crear el pedido

**Revisa:**

- código vacío;
- cantidad 0 o negativa;
- tamaño sin seleccionar;
- fecha inválida.

**Solución:** corrige el campo indicado. La app muestra un aviso específico.

### 4.2. “No se pudo crear el pedido en Supabase”

**Causa:** falta de red, sesión vencida o error del servidor.

**Solución:** verifica internet, bloquea y vuelve a entrar, e intenta de nuevo.

### 4.3. “No se pudieron guardar los ítems del pedido”

**Causa:** la cabecera del pedido se creó, pero falló el detalle. La app intenta
borrar la cabecera para no dejar un pedido incompleto.

**Solución:** actualiza la lista. Si el pedido aparece sin ítems, repórtalo con
el código exacto.

### 4.4. “No se puede confirmar: hay líneas sin una pieza catalogada…”

**Causa:** el pedido usa un SKU que no existe en el catálogo.

**Solución:** un dueño o gerente debe dar de alta o vincular la pieza en
Supabase antes de confirmar. Esta versión de la app no tiene pantalla de
catálogo.

### 4.5. El pedido se confirmó, pero el stock no cambió

**Revisa:**

1. que el pedido esté en **Confirmados**;
2. que estés viendo la pieza correcta;
3. que la cantidad no se haya sumado a otra pieza con el mismo SKU;
4. que la app haya recargado (cambia de pestaña o vuelve a entrar).

Si el pedido está **Confirmado** y el stock sigue igual, revisa `piezas.stock` en
Supabase y reporta el caso con el código del pedido.

### 4.6. No puedo recibir un pedido parcial

**Causa:** la app no tiene recepción parcial.

**Solución:** recibe la orden completa y registra la diferencia como merma, o
cancela y crea una orden nueva con la cantidad correcta.

### 4.7. No puedo editar un pedido

**Causa:** los pedidos no se editan desde la app.

**Solución:** cancela el pedido y crea uno nuevo.

### 4.8. El pedido desapareció de “En proceso”

**Causa:** ya fue confirmado o cancelado.

**Solución:** búscalo en **Confirmados** o **Cancelados**.

---

## 5. Inventario, mermas y mantenimiento

### 5.1. No encuentro cómo sumar o restar stock

**Causa:** no existe ajuste manual.

**Solución:**

- sumar stock: recibe un pedido;
- restar stock: registra un mantenimiento con pieza reemplazada.

### 5.2. La merma no descuenta stock

**Causa:** es el comportamiento correcto. La merma es un registro de calidad, no
un movimiento de inventario.

**Solución:** si la pieza se retiró, usa **Mantenimiento** con pieza reemplazada.

### 5.3. “No hay piezas disponibles” al guardar merma

**Causa:** no hay piezas en el catálogo o no se seleccionó ninguna.

**Solución:** verifica que la máquina tenga piezas y selecciona una.

### 5.4. “Elige una pieza e indica una cantidad y un motivo válidos”

**Causa:** falta pieza, cantidad o motivo.

**Solución:** completa los tres campos. La cantidad debe ser un entero mayor o
igual a 1.

### 5.5. “La cantidad a reemplazar supera el stock disponible”

**Causa:** intentas descontar más piezas de las que hay.

**Solución:** corrige la cantidad o repón el stock primero.

### 5.6. “Indica la cantidad reemplazada o elige ‘sin pieza retirada’”

**Causa:** seleccionaste una pieza, pero dejaste la cantidad en 0.

**Solución:** escribe la cantidad o selecciona **Sin pieza retirada / solo
inspección**.

### 5.7. “Indica el motivo del reemplazo”

**Causa:** hay una pieza reemplazada, pero el motivo está vacío.

**Solución:** describe el trabajo realizado.

### 5.8. “Falta el tiempo” al guardar mantenimiento

**Causa:** el campo de horas está vacío.

**Solución:** escribe las horas detenidas, aunque sean `0`.

### 5.9. El mantenimiento se guardó, pero el stock no bajó

**Revisa:**

- que hayas seleccionado una pieza (no “sin pieza retirada”);
- que la cantidad sea mayor a 0;
- que la pieza sea la correcta;
- que la app haya recargado.

### 5.10. No puedo editar ni borrar una merma o un mantenimiento

**Causa:** la app no tiene edición ni borrado de historial.

**Solución:** corrige desde Supabase con apoyo técnico. No borres registros sin
autorización.

### 5.11. El stock se ve negativo

**Causa:** dato inconsistente por una operación previa o una corrección manual.

**Solución:** revisa `piezas.stock` y los mantenimientos asociados. Corrige desde
Supabase solo con autorización y deja registro del cambio.

---

## 6. Costos

### 6.1. No veo la pestaña “Costos”

**Causa:** tu rol es `worker`.

**Solución:** solo dueño y gerente ven costos. Si necesitas acceso, pide al dueño
que te cree como gerente.

### 6.2. “Esta pantalla es exclusiva para gerentes y dueño”

**Causa:** abriste la pantalla con un rol de trabajador.

**Solución:** vuelve al panel. No intentes forzar el acceso.

### 6.3. “Costo no válido”

**Causa:** el valor no es numérico o es negativo.

**Solución:** escribe un número igual o mayor a cero.

### 6.4. El costo total es 0

**Causa:** no hay tarifas configuradas o no hay mantenimientos con horas/piezas.

**Solución:** captura las tarifas y registra mantenimientos.

### 6.5. El costo se guardó solo en el dispositivo

**Causa:** falló la escritura en Supabase.

**Solución:** verifica internet y vuelve a capturar el valor. El aviso indica que
el cambio no llegó a la nube.

### 6.6. No hay moneda

**Causa:** la app no maneja moneda.

**Solución:** define internamente qué moneda representan los números. No se
convierten divisas.

---

## 7. Sincronización y red

### 7.1. “No hay conexión con Supabase”

**Causa:** sin internet, DNS, firewall o proyecto pausado.

**Solución:**

1. prueba otra red;
2. desactiva VPN si interfiere;
3. confirma que el proyecto de Supabase esté activo;
4. vuelve a intentar.

### 7.2. Los cambios no aparecen en otro dispositivo

**Causa:** Realtime puede tardar, o el otro dispositivo no ha recargado.

**Solución:**

1. espera unos segundos;
2. cambia de pestaña;
3. bloquea y vuelve a entrar;
4. verifica el dato en Supabase.

### 7.3. La app abrió con datos viejos

**Causa:** mostró la caché local antes de terminar la carga.

**Solución:** espera a que termine la sincronización o vuelve a iniciar sesión.

### 7.4. “No se pudo restaurar la sesión de Supabase”

**Causa:** token vencido o sin red.

**Solución:** inicia sesión de nuevo.

### 7.5. “Supabase no está configurado en esta instalación”

**Causa:** el APK se compiló sin las variables de entorno públicas.

**Solución:** usa el APK correcto. No es un problema que se resuelva desde la
pantalla.

### 7.6. “Actualizar accesos” / “No se pueden habilitar las cuentas…”

**Causa:** falló la limpieza local de accesos del prototipo.

**Solución:** toca **Reintentar actualización**. Si persiste, revisa el
almacenamiento del teléfono o reinstala el APK correcto.

### 7.7. Trabajé sin internet y perdí cambios

**Causa:** no hay cola de reintentos. Las operaciones sin red no se envían
después.

**Solución:** vuelve a capturar los datos con conexión. Revisa el historial para
evitar duplicados.

---

## 8. Empresa y plantas

### 8.1. No puedo editar la empresa

**Causa:** eres trabajador.

**Solución:** solo dueño y gerente pueden editar.

### 8.2. No puedo agregar otra planta

**Causa:** ya hay 3 plantas.

**Solución:** edita o elimina una planta existente.

### 8.3. No puedo eliminar una planta

**Causas:**

- es la única planta;
- tiene registros relacionados que impiden el borrado;
- no tienes rol de dueño/gerente.

**Solución:** conserva al menos una planta. Si tiene registros, revisa las
dependencias en Supabase.

### 8.4. Cambié de planta, pero el inventario es el mismo

**Causa:** el catálogo se carga completo por empresa; no se filtra por planta.

**Solución:** es el comportamiento actual. No uses plantas como almacenes
separados.

---

## 9. Reinicio de accesos

### 9.1. No veo “Zona de riesgo”

**Causas:**

- no eres dueño;
- estás en modo local;
- la app no está conectada a Supabase.

**Solución:** solo el dueño en modo nube puede usarla.

### 9.2. “Solo la cuenta dueña puede reiniciar los accesos”

**Causa:** intentaste ejecutar el reinicio con otro rol o con una sesión vencida.

**Solución:** inicia sesión como dueño.

### 9.3. “Esta acción necesita la sesión de Supabase”

**Causa:** la app está en modo local.

**Solución:** usa el APK conectado a Supabase.

### 9.4. Después del reinicio no puedo entrar con mi cuenta anterior

**Causa:** todas las cuentas fueron eliminadas, incluida la del dueño.

**Solución:** crea el nuevo dueño desde **Crear cuenta**. Las cuentas anteriores
ya no existen.

### 9.5. Los registros históricos muestran “Usuario”

**Causa:** el autor fue eliminado y su referencia quedó vacía.

**Solución:** es el comportamiento esperado. El historial se conserva, pero ya no
tiene nombre de autor.

---

## 10. Preguntas frecuentes

**¿La app funciona sin internet?**
No para operar. Puede mostrar caché, pero las operaciones requieren Supabase.

**¿Un trabajador puede ver costos?**
No. La pestaña no aparece y el servidor también lo impide.

**¿Un trabajador puede crear cuentas?**
No. Solo dueño y gerente administran el equipo; los gerentes solo crean
trabajadores.

**¿Un gerente puede crear otro gerente?**
No. Solo el dueño.

**¿Puedo tener dos dueños?**
No desde la app. Hay un dueño por empresa. Para cambiarlo, usa **Zona de
riesgo**.

**¿Puedo cambiar el correo del dueño?**
No desde la app. Se hace desde Supabase Auth.

**¿Puedo recuperar una cuenta eliminada?**
No. Hay que crearla de nuevo.

**¿Puedo recuperar un PIN?**
No. Hay que eliminar y recrear la cuenta del trabajador.

**¿Puedo usar la misma cuenta en dos teléfonos?**
Sí, pero las operaciones simultáneas pueden chocar. La última escritura gana.

**¿Cuántas plantas puedo tener?**
Tres.

**¿Cuántas empresas puedo tener?**
Una por proyecto.

**¿Puedo crear máquinas o piezas desde la app?**
No. El catálogo se administra en Supabase. La app solo clasifica piezas
existentes y puede bloquear la recepción de SKUs no catalogados.

**¿Puedo ajustar el stock manualmente?**
No. Se cambia al recibir pedidos o al registrar mantenimientos con reemplazo.

**¿Puedo editar un pedido?**
No. Cancela y crea otro.

**¿Puedo recibir parcialmente un pedido?**
No. Recibe completo y registra la diferencia como merma, o cancela y recrea.

**¿La merma descuenta stock?**
No.

**¿El mantenimiento descuenta stock?**
Solo si seleccionas una pieza reemplazada y una cantidad mayor a cero.

**¿Los costos tienen moneda?**
No. Son números locales; la moneda la define el proceso interno.

**¿Puedo exportar reportes?**
No desde la app. Consulta Supabase o usa herramientas externas.

**¿Hay notificaciones de stock crítico?**
No hay push. Las alertas se ven en **Inicio** y **Inventario**.

**¿Los datos se cifran?**
El tráfico va por HTTPS. El PIN se guarda como hash. No hay cifrado de extremo a
extremo ni cifrado adicional de los registros operativos en la app.

**¿Hay bitácora de auditoría?**
No hay una pantalla de auditoría. Las mermas y mantenimientos guardan fecha y
autor; los pedidos guardan estado y fechas.

**¿Puedo borrar todos los datos?**
No desde la app en modo nube. **Zona de riesgo** solo borra cuentas. El borrado
de datos operativos se hace desde Supabase con respaldo y autorización.

---

## 11. Glosario

| Término | Significado |
| --- | --- |
| **APK** | Archivo instalable de Android. |
| **Supabase** | Servicio en la nube con autenticación, base de datos PostgreSQL y Realtime. |
| **Auth** | Módulo de autenticación de Supabase. |
| **Perfil** | Fila en `perfiles` que asocia un usuario de Auth con empresa, planta, rol y nombre. |
| **Rol** | `owner` (dueño), `manager` (gerente) o `worker` (trabajador). |
| **RLS** | Row Level Security: reglas que limitan qué filas puede ver o cambiar cada usuario. |
| **SKU** | Código único de una pieza. |
| **Stock** | Cantidad disponible de una pieza. |
| **Stock mínimo** | Umbral por debajo del cual la pieza se marca como crítica. |
| **Merma** | Registro de pieza perdida, rota, fuera de medida o incompleta. No mueve stock. |
| **Mantenimiento** | Registro de paro o reemplazo; puede descontar stock. |
| **Pedido** | Orden de compra de una pieza a un proveedor. |
| **Recepción** | Confirmación de que el pedido llegó y suma de stock. |
| **Planta** | Ubicación operativa de la empresa. Máximo 3. |
| **Terminal** | Identificador de la instalación/planta activa. |
| **PIN** | Código numérico personal del trabajador. |
| **Hash** | Transformación irreversible que permite verificar un PIN sin guardarlo en claro. |
| **RPC** | Función de base de datos invocada desde la app. |
| **Realtime** | Canal que avisa a la app cuando cambian datos. |
| **SQLite** | Base local del teléfono usada como caché. |
| **Caché** | Copia local de datos de la nube. |
| **Write-through** | La app escribe en la nube y luego actualiza la copia local. |
| **Idempotente** | Una operación que puede repetirse sin duplicar el efecto. |
| **Última escritura gana** | En un conflicto, prevalece el último cambio recibido. |
| **Zona de riesgo** | Sección de Equipo para borrar todas las cuentas y crear un dueño nuevo. |

---

## 12. Antes de pedir soporte

Recopila:

1. versión de la app (1.0.4);
2. modelo de teléfono y versión de Android;
3. rol con el que ocurrió (`owner`, `manager`, `worker`);
4. pantalla exacta;
5. pasos para reproducirlo;
6. mensaje exacto, sin contraseñas ni PIN;
7. fecha y hora aproximada;
8. si había internet;
9. si el problema se resuelve al bloquear y volver a entrar;
10. código de pedido, SKU o nombre de planta implicados.

**Nunca envíes:**

- contraseñas;
- PIN;
- tokens;
- claves `service_role`;
- cadenas de conexión;
- capturas del panel de Supabase con datos sensibles.

---

## 13. Checklist de diagnóstico rápido

- [ ] ¿Hay internet?
- [ ] ¿La sesión sigue activa?
- [ ] ¿El rol es el correcto?
- [ ] ¿El perfil está activo en Supabase?
- [ ] ¿El pedido está en el estado esperado?
- [ ] ¿La pieza existe en el catálogo?
- [ ] ¿El stock alcanza para el mantenimiento?
- [ ] ¿Se capturó una tarifa de costo?
- [ ] ¿La planta seleccionada es la correcta?
- [ ] ¿Otra persona cambió el mismo dato?
- [ ] ¿Bloquear y volver a entrar corrige el problema?
