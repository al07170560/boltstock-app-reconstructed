# 📋 BITÁCORA DE CONTROL Y MATRIZ DE CASOS DE PRUEBA
## BOLTSTOCK INDUSTRIAL — Sistema Móvil de Control de Planta y Taller

---

## 1. Bitácora de Versiones y Evolución del Proyecto

### 📌 Versión Base (Legacy v0.1.0)
* **Estructura Monolítica:** Un único archivo `App.js` de 989 líneas que combinaba estilos, vistas, simulación de datos estáticos y lógica sin separación de responsabilidades.
* **Persistencia:** Inexistente. Cualquier recarga o cierre de la aplicación reiniciaba los valores a datos mock fijos.
* **Flujo Operativo:** Datos estáticos sin reactividad real entre módulos; el stock de piezas no se descontaba al reportar roturas ni aumentaba al recibir órdenes de compra.
* **Seguridad:** Sin control de acceso ni autenticación de terminal.

---

### 🚀 Cambios del Día (Modular Release v1.0.0)

| Módulo / Componente | Modificación Realizada | Beneficio Operacional |
| :--- | :--- | :--- |
| **Arquitectura Modular (`src/`)** | Desacoplamiento en carpetas estándar: `components/`, `constants/`, `context/`, `data/`, `navigation/`, `screens/`, `services/`. | Código limpio, mantenible y escalable; `App.js` reducido a orquestador de inicio. |
| **Persistencia Segura (`AsyncStorage`)** | Implementación de [`src/services/storage.js`](file:///C:/Users/ellio/AppsMoviles/src/services/storage.js) con `multiGet`, `multiRemove` y fallback con manejo seguro de excepciones. | Almacenamiento offline de stock de máquinas, mermas semanales, pedidos y claves. |
| **Navegación Industrial** | Ajuste en [`src/navigation/BottomTabNavigator.js`](file:///C:/Users/ellio/AppsMoviles/src/navigation/BottomTabNavigator.js) configurando `tabBarStyle: { display: 'none' }`. | Se eliminó la barra de emojis inferior sin romper las rutas de navegación internas ni el código. |
| **Ingreso Eficiente por SKU** | Modales [`ModalNuevoPedido.js`](file:///C:/Users/ellio/AppsMoviles/src/components/ModalNuevoPedido.js) y [`ModalRegistroMerma.js`](file:///C:/Users/ellio/AppsMoviles/src/components/ModalRegistroMerma.js) con auto-detección del nombre y máquina asociada. | **No se pide escribir el nombre**: al ingresar o tocar el SKU, el sistema resuelve nombre, máquina y stock de inmediato. |
| **Control de Acceso / Login** | Creación de [`src/screens/LoginScreen.js`](file:///C:/Users/ellio/AppsMoviles/src/screens/LoginScreen.js) con teclado numérico en pantalla y casillas visuales para **PIN de 6 dígitos (`000000`)**. | Sin campo de usuario para agilizar el desbloqueo rápido de la terminal en piso de planta. |
| **Seguridad de Administrador** | Creación de [`src/screens/ChangePasswordScreen.js`](file:///C:/Users/ellio/AppsMoviles/src/screens/ChangePasswordScreen.js) que exige **Usuario y Contraseña** (`admin` / `admin123`) para autorizar el cambio del PIN de la terminal. | Protege la terminal de cambios de clave no autorizados por operarios. |

---

## 2. Clasificación de Alcance: ¿Qué puedes probar HOY?

```mermaid
flowchart TD
    A["BOLTSTOCK INDUSTRIAL"] --> B["🟢 LISTO PARA PROBAR HOY (100% Funcional)"]
    A --> C["🟡 ROADMAP / ETAPAS FUTURAS"]

    B --> B1["Login Operativo (PIN 6 dígitos: 000000)"]
    B --> B2["Supervisor Gate (Usuario: admin / Clave: admin123)"]
    B --> B3["Cambio dinámico y persistente de PIN de Terminal"]
    B --> B4["Detección automática de repuesto por SKU (Mermas y Pedidos)"]
    B --> B5["Descuento automático de stock por incidencias/mermas"]
    B --> B6["Recepción de pedidos y aumento reactivo de inventario"]
    B --> B7["Cambio de planta industrial y reset de fábrica"]
    B --> B8["Persistencia local offline completa (AsyncStorage)"]

    C --> C1["Escaneo físico con cámara nativa (Barcode / QR)"]
    C --> C2["Sincronización Cloud con Backend REST / GraphQL"]
    C --> C3["Impresión térmica de etiquetas para taller"]
```

---

## 3. Matriz Completa de Casos de Prueba

### Módulo 1: Control de Acceso y Login (Terminal de Operadores)

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-LOG-01** | Inicio de sesión exitoso con clave predeterminada | **Normal** | PIN: `000000` | 1. Abrir la aplicación.<br>2. Digitar `000000` usando el teclado en pantalla o físico. | Las 6 casillas se marcan en verde, se muestra `✓ Acceso autorizado` y se ingresa automáticamente a la pantalla de Inicio. |
| **CP-LOG-02** | Intento con PIN numérico incorrecto | **Inválido** | PIN: `123456` | 1. En la pantalla de login, digitar `123456`. | Las casillas se iluminan en rojo, el contenedor vibra y hace una animación de sacudida (shake), muestra `⚠️ Contraseña incorrecta` y reinicia las casillas a vacío tras 700ms. |
| **CP-LOG-03** | Ingreso incompleto de dígitos | **Inválido** | PIN: `0000` (4 dígitos) | 1. Ingresar 4 ceros.<br>2. Esperar o no presionar nada más. | El sistema no autoriza el acceso; mantiene los 4 círculos marcados en azul y permanece en espera de los 2 dígitos faltantes. |
| **CP-LOG-04** | Ingreso con botón de acceso rápido | **Normal** | Click en botón `⚡ Ingresar clave actual` | 1. Tocar el botón inferior de auto-completado. | Llena de inmediato los 6 dígitos con la clave activa y desbloquea el sistema. |
| **CP-LOG-05** | Botones de edición del teclado en pantalla | **Normal** | Teclas `C` y `⌫` | 1. Digitar `123`.<br>2. Presionar `⌫` (borra el 3).<br>3. Presionar `C` (limpia todo). | El dígito se borra de uno en uno con `⌫` y la casilla se vacía por completo al presionar `C`. |
| **CP-LOG-06** | Bloqueo manual de la terminal | **Normal** | Botón `🔒 Bloquear` | 1. Estando en cualquier pantalla, tocar `🔒 Bloquear` en el Header superior. | La sesión se cierra de inmediato y retorna a la pantalla de Login bloqueada. |

---

### Módulo 2: Seguridad de Administrador y Cambio de Contraseña

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-SEC-01** | Autenticación válida de supervisor | **Normal** | Usuario: `admin`<br>Contraseña: `admin123` | 1. En Login o en Pantalla Planta, tocar `⚙️ Cambiar Contraseña (Acceso Admin)`.<br>2. Ingresar usuario y clave.<br>3. Tocar `Validar y Configurar Contraseña`. | Se muestra banner verde `✓ AUTORIZADO COMO ADMINISTRADOR` y se habilita el formulario para cambiar el PIN. |
| **CP-SEC-02** | Credenciales de supervisor incorrectas | **Inválido** | Usuario: `admin`<br>Contraseña: `erronea` | 1. Ingresar contraseña incorrecta.<br>2. Tocar botón de validación. | Muestra mensaje en rojo `⚠️ Credenciales incorrectas. Verifica usuario y contraseña` y no permite ver ni modificar el PIN. |
| **CP-SEC-03** | Cambio exitoso del PIN de terminal | **Normal** | Nuevo PIN: `888999`<br>Confirmación: `888999` | 1. Validarse como admin.<br>2. Escribir `888999` en nuevo PIN y en confirmación.<br>3. Tocar `💾 Guardar y Actualizar PIN`. | Alerta confirmando actualización. Al bloquear la terminal, el login ahora exige `888999` para entrar. |
| **CP-SEC-04** | Discrepancia entre nuevo PIN y confirmación | **Inválido** | Nuevo PIN: `888999`<br>Confirmación: `888990` | 1. Escribir valores distintos en ambos campos.<br>2. Tocar botón de guardar. | Alerta `Error: Los dos campos de PIN no coinciden`. No se guarda el cambio. |
| **CP-SEC-05** | Longitud de nuevo PIN no válida | **Inválido** | Nuevo PIN: `1234` | 1. Escribir menos de 6 dígitos.<br>2. Intentar guardar. | Alerta `Error: El nuevo PIN debe tener exactamente 6 dígitos numéricos`. |

---

### Módulo 3: Pantalla de Inicio (Dashboard de Planta)

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-INI-01** | Visualización de indicadores operativos | **Normal** | Carga inicial | 1. Desbloquear la terminal e ingresar a Inicio. | Muestra Terminal de Planta activa, tarjeta amarilla de Inventario con total de Uds, tarjeta azul de Pedidos con órdenes activas y resumen de mermas. |
| **CP-INI-02** | Navegación hacia Inventario | **Normal** | Click en tarjeta `INVENTARIO →` | 1. Tocar la tarjeta amarilla. | Navega directamente a la pantalla de inventario de maquinaria y stock. |
| **CP-INI-03** | Navegación hacia Pedidos | **Normal** | Click en tarjeta `PEDIDOS Y DESPACHO →` | 1. Tocar la tarjeta azul. | Navega directamente al listado de órdenes y despacho. |
| **CP-INI-04** | Navegación hacia Configuración de Planta | **Normal** | Click en botón `⚙ Cambiar Planta Industrial` | 1. Tocar el botón inferior. | Navega a la pantalla de selección de empresa y planta. |

---

### Módulo 4: Inventario, Maquinaria y Control de Stock

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-INV-01** | Selección y desglose de repuestos por máquina | **Normal** | Selección: `T-CNC-01` | 1. En Inventario, tocar la tarjeta del `Torno CNC Mazak QTN-200`. | Se abre la vista detallada de la máquina mostrando sus 4 repuestos asociados, stock actual, stock mínimo y estado. |
| **CP-INV-02** | Incremento y decremento manual de stock | **Normal** | Botones `[+]` y `[-]` | 1. En un repuesto con 14 unidades, presionar `[+]`.<br>2. Presionar `[-]`. | El stock cambia en tiempo real a 15 y luego a 14, actualizando inmediatamente las métricas globales y guardando en almacenamiento local. |
| **CP-INV-03** | Detección de Stock Crítico | **Normal** | Reducción hasta `<= stockMinimo` | 1. Reducir el stock de una pieza por debajo de su umbral mínimo. | La pieza cambia su insignia a `CRÍTICO` en rojo y el contador de piezas críticas en el Dashboard aumenta. |
| **CP-INV-04** | Retorno entre niveles de inventario | **Normal** | Botón `← Volver a lista de máquinas` | 1. Presionar el botón de retorno. | Regresa a la vista general de maquinaria sin recargar la pantalla. |

---

### Módulo 5: Reporte de Merma / Bajas (Auto-asignación por SKU)

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-MER-01** | **Detección automática de nombre por SKU (Sin escribir nombre)** | **Normal** | Código: `SKU-7742` | 1. En Inventario, tocar `+ Reportar Nueva Pieza de Baja`.<br>2. Digitar o tocar el chip `SKU-7742`. | **No pide ingresar el nombre**. Se despliega la tarjeta verde: `✓ Inserto de Carburo Tungsteno`, indicando Máquina `T-CNC-01` y Stock actual de 14 Uds. |
| **CP-MER-02** | Confirmación de baja y descuento automático de stock | **Normal** | Incidencia: `Pieza Rota`<br>SKU: `SKU-7742`<br>Cantidad: `2` | 1. Seleccionar tipo de incidencia.<br>2. Indicar cantidad 2.<br>3. Tocar `Confirmar y Descontar Stock`. | Muestra alerta de éxito. El stock de la pieza en el inventario baja de 14 a 12 de forma automática y se suma al registro semanal de roturas. |
| **CP-MER-03** | Cantidad inválida al reportar merma | **Inválido** | Cantidad: `0` | 1. Intentar registrar una merma con 0 unidades. | Alerta `Error: La cantidad debe ser mayor a 0`. La transacción se cancela. |
| **CP-MER-04** | Ingreso de código no catalogado | **Excepción** | Código: `SKU-9999` | 1. Ingresar un código inexistente en el catálogo. | Muestra advertencia informativa amarilla indicando que se registrará como código libre, sin arrojar error ni cerrar la app. |
| **CP-MER-05** | Apertura preseleccionada desde una pieza | **Normal** | Tocar `[⚠️ Merma]` en la tarjeta de una pieza | 1. En el desglose de una máquina, tocar el botón de merma de una pieza específica. | El modal abre directamente con el código SKU y el nombre de esa pieza ya seleccionados. |

---

### Módulo 6: Pedidos, Reabastecimiento y Despacho

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-PED-01** | **Creación de orden con nombre auto-asignado por SKU** | **Normal** | SKU: `SKU-801`<br>Cantidad: `20`<br>Proveedor: `Distribuidor Alfa` | 1. En Pedidos, presionar `+ Crear Nueva Orden de Pedido`.<br>2. Tocar chip `SKU-801`.<br>3. Presionar `Generar Orden de Despacho`. | **No pide el nombre**. Detecta `Sensor Inductivo M12 (PH-100T)`, crea la orden con código `BS-2026-XXX` en estado `En Tránsito`. |
| **CP-PED-02** | Cantidad inválida al generar orden | **Inválido** | Cantidad: `-5` o `0` | 1. Colocar cantidad menor o igual a cero. | Alerta `Error: La cantidad a ordenar debe ser mayor a 0`. |
| **CP-PED-03** | Recepción de pedido e ingreso automático a inventario | **Normal** | Orden en tránsito existente | 1. En una orden con estado `En Tránsito`, tocar `Confirmar Recepción de Pedido`.<br>2. Confirmar en el diálogo. | La orden cambia su estado a `Recibido` (verde) y las unidades pedidas se suman de forma automática al stock del repuesto en inventario. |

---

### Módulo 7: Cambio de Planta y Restablecimiento

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-EMP-01** | Cambio de Planta Industrial activa | **Normal** | Selección: `Industrias Metalmecánicas Monterrey` | 1. En la vista de Empresa, tocar la segunda planta.<br>2. Presionar `Confirmar e ir a Inicio`. | El Header y Dashboard actualizan el nombre y código de planta activa (`MONTERREY, NL`). |
| **CP-EMP-02** | Restablecimiento a valores de fábrica | **Normal** | Botón `🔄 Restablecer Inventario de Fábrica` | 1. Tocar el botón de restablecimiento y confirmar el diálogo. | Borra las modificaciones de `AsyncStorage`, restablece el stock inicial, mermas de ejemplo, pedidos originales y regresa el PIN a `000000`. |

---

### Módulo 8: Persistencia Offline (AsyncStorage)

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-STO-01** | Retención de datos tras cierre o recarga de la app | **Normal** | Modificar stock, reportar 1 merma y crear 1 pedido | 1. Realizar operaciones en taller.<br>2. Forzar recarga de Expo (`r` en terminal o cerrar app).<br>3. Volver a abrir la app. | Toda la información permanece exactamente como se dejó (mermas, stock descontado, pedidos creados y nuevo PIN). |

---

## 4. Registro de Ejecución de Pruebas Rápidas (Checklist para hoy)

| Caso de Prueba | Funcionalidad Clave | ¿Probado? | Resultado |
| :---: | :--- | :---: | :---: |
| **CP-LOG-01** | Login con clave `000000` (6 dígitos) | [ ] | Pendiente |
| **CP-LOG-02** | Login con clave incorrecta (animación shake y vibración) | [ ] | Pendiente |
| **CP-SEC-01** | Autenticación Admin con `admin` / `admin123` | [ ] | Pendiente |
| **CP-SEC-03** | Cambio de PIN a uno personalizado (ej. `123456`) | [ ] | Pendiente |
| **CP-MER-01** | Auto-asignación de nombre al poner SKU en Merma | [ ] | Pendiente |
| **CP-MER-02** | Descuento automático de stock tras registrar merma | [ ] | Pendiente |
| **CP-PED-01** | Creación de pedido con auto-detección de nombre por SKU | [ ] | Pendiente |
| **CP-PED-03** | Recepción de pedido con suma automática al inventario | [ ] | Pendiente |
| **CP-STO-01** | Persistencia offline al recargar la aplicación | [ ] | Pendiente |

> [!NOTE]
> Este documento se mantendrá actualizado con las nuevas versiones y ampliaciones del sistema.

---

## 5. Versión 2.0 — Integración de Roles, SQLite y Costos de Producción

Esta sección documenta la fusión entre el proyecto original (arriba) y los avances recuperados de la última APK, ya incorporados al código de este repositorio. **Los casos de prueba del punto 3 (Módulos 1 a 8) ya no reflejan el comportamiento actual del login y la seguridad de administrador**, porque esos flujos cambiaron a propósito por seguridad (ya no hay PIN ni contraseña de fábrica). El resto de los módulos (Inicio, Inventario, Pedidos) conserva su lógica, solo que ahora vive repartida entre `AppContext`, `src/domain/businessRules.js` y `src/services/database.js` en vez de estar todo en la pantalla.

### 📌 Cambios de Arquitectura (v1.0.0 → v2.0.0)

| Módulo / Componente | Qué cambió | Por qué |
| :--- | :--- | :--- |
| **Persistencia** | `AsyncStorage` (`src/services/storage.js`) → `expo-sqlite` + `expo-secure-store` + `expo-crypto` (`src/services/database.js`). Al primer inicio migra los datos antiguos de forma transaccional y los verifica antes de borrar las claves viejas. | Datos relacionales reales (usuarios, mermas, mantenimientos) y contraseñas con hash salado en vez de texto plano. |
| **Reglas de negocio** | Se extrajeron a `src/domain/businessRules.js` (con pruebas en `businessRules.test.js`). | Antes la validación vivía mezclada en cada pantalla; ahora es reutilizable y queda cubierta por pruebas automáticas. |
| **Roles de acceso** | Antes solo existía "operador" (PIN) y "admin" (usuario/clave fijos `admin`/`admin123`). Ahora hay tres roles: **Trabajador** (usuario + PIN de 4 a 6 dígitos), **Gerente** (usuario + contraseña de 8+ caracteres) y **Dueño** (usuario + contraseña, único que crea gerentes). | Antes un solo "admin" lo hacía todo; ahora el dueño delega sin compartir su propia cuenta. |
| **Primer uso** | Ya no hay PIN (`000000`) ni usuario/clave (`admin`/`admin123`) de fábrica. La primera vez que se abre la app, pide crear la cuenta del dueño (nombre, usuario, contraseña). | Evita que cualquiera entre con una clave conocida de antemano. |
| **Migración de accesos** | Al abrir por primera vez esta versión, se borran una sola vez (con un marcador de versión) las cuentas antiguas guardadas en el dispositivo, para obligar a crear accesos nuevos. Inventario, pedidos, mermas y mantenimientos **no se tocan**. | Las contraseñas viejas estaban en texto plano; no se migran como hash, se piden de nuevo. |
| **`ModalRegistroMerma.js`** | Se integró dentro de `InventoryScreen.js` (ya no es un modal aparte). | Simplifica el flujo: se reporta la merma sin salir de Inventario. |
| **`CambiarPINScreen.js`** | Pasó de cambiar un PIN de 6 dígitos a administrar usuario/contraseña del dueño, y agregó el botón "Restablecer accesos" (borra cuentas sin borrar inventario/pedidos/costos). | El concepto de "PIN de terminal compartido" desapareció junto con el login por PIN único. |
| **Pantallas nuevas** | `TeamManagementScreen.js` (alta/baja de trabajadores y gerentes), `MaintenanceScreen.js` (mantenimientos y refacciones retiradas), `ProductionAnalyticsScreen.js` (costos por hora detenida y por pieza, solo visible para dueño/gerente). | Funcionalidad nueva pedida para control de planta y costos. |
| **Navegación** | Barra inferior propia `BottomNavigationBar.js` (antes estaba oculta); aparece una pestaña extra "Costos" solo si el rol puede verla. | Mejora de UI y acceso condicionado por rol. |

### 🟢 Nueva Matriz de Casos de Prueba (reemplaza los de Login/Seguridad del punto 3)

#### Módulo 1 (v2): Acceso por Roles

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-LOG2-01** | Primer uso: alta de la cuenta del dueño | **Normal** | Nombre, usuario, contraseña (8+ caracteres) | 1. Abrir la app por primera vez (sin cuentas creadas).<br>2. Llenar nombre, usuario y contraseña.<br>3. Tocar "Crear cuenta del dueño". | Se crea la cuenta, inicia sesión como dueño y entra a la app. No existe ningún usuario/clave predeterminado. |
| **CP-LOG2-02** | Acceso de trabajador | **Normal** | Usuario y PIN (4-6 dígitos) asignados antes por el dueño/gerente | 1. Elegir pestaña "Trabajador".<br>2. Escribir usuario y PIN.<br>3. Tocar "Entrar". | Entra con permisos limitados (sin ver costos ni poder administrar equipo). |
| **CP-LOG2-03** | Acceso de dueño/gerente | **Normal** | Usuario y contraseña | 1. Elegir pestaña "Dueño / Gerente".<br>2. Escribir usuario y contraseña.<br>3. Tocar "Entrar". | Entra con permisos según su rol (gerente ve costos pero no crea gerentes; dueño puede todo). |
| **CP-LOG2-04** | Bloqueo temporal por intentos fallidos | **Inválido** | 3 intentos con credenciales incorrectas | 1. Fallar el login 3 veces seguidas. | Se bloquea el acceso por 30 segundos con cuenta regresiva visible; no se puede reintentar hasta que termine. |
| **CP-LOG2-05** | Migración de accesos pendiente | **Excepción** | Primer inicio tras actualizar desde v1 | 1. Abrir la app actualizada por primera vez. | Si la migración de accesos no terminó, se muestra pantalla de "Actualizar accesos" con botón "Reintentar actualización" en vez del login normal. |

#### Módulo 2 (v2): Administración de Equipo (antes "Seguridad de Administrador")

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-EQU-01** | Dueño crea una cuenta de trabajador | **Normal** | Nombre, usuario, PIN 4-6 dígitos | 1. En "Equipo de trabajo", elegir "Trabajador".<br>2. Llenar nombre, usuario y PIN.<br>3. Tocar "Crear acceso". | Aparece en "Cuentas registradas" y puede iniciar sesión de inmediato. |
| **CP-EQU-02** | Gerente intenta crear otro gerente | **Inválido** | Rol actor: gerente | 1. Iniciar sesión como gerente.<br>2. Entrar a "Equipo de trabajo". | Solo aparece la opción "Trabajador"; no puede crear cuentas de gerente (solo el dueño puede). |
| **CP-EQU-03** | Eliminar una cuenta del equipo | **Normal** | Cuenta existente | 1. Tocar "Eliminar" en una cuenta.<br>2. Confirmar en el diálogo. | La cuenta desaparece de la lista y ya no puede iniciar sesión. |
| **CP-EQU-04** | Verificación de identidad del dueño | **Normal** | Usuario y contraseña del dueño | 1. Ir a Seguridad / "Verificación del dueño".<br>2. Escribir usuario y contraseña correctos. | Pasa a la pantalla "Cuenta del dueño" (cambiar usuario/contraseña, restablecer accesos). |
| **CP-EQU-05** | Restablecer accesos | **Normal** | Botón "Borrar cuentas y volver al alta" | 1. Confirmar el diálogo de advertencia. | Se eliminan todas las cuentas (dueño, gerentes, trabajadores) y vuelve la pantalla de alta del dueño. Inventario, pedidos, mantenimientos y costos **no se borran**. |

#### Módulo 9 (nuevo): Mantenimiento y Refacciones

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-MANT-01** | Registrar mantenimiento con reemplazo de pieza | **Normal** | Máquina, pieza, cantidad, horas detenidas, motivo | 1. Elegir máquina y pieza reemplazada.<br>2. Indicar horas detenidas y motivo.<br>3. Tocar "Guardar mantenimiento". | El stock de la pieza baja por la cantidad reemplazada; el registro queda en la lista con fecha y usuario. |
| **CP-MANT-02** | Registrar mantenimiento sin reemplazar piezas | **Normal** | "Sin pieza retirada / solo inspección" | 1. Dejar la opción "sin pieza".<br>2. Indicar horas y motivo. | Se guarda el registro sin descontar stock. |
| **CP-MANT-03** | Falta el tiempo detenido | **Inválido** | Campo "horas" vacío | 1. Dejar vacío el campo de horas.<br>2. Tocar "Guardar". | Alerta pidiendo registrar las horas (puede ser 0 si no hubo paro). |

#### Módulo 10 (nuevo): Costos de Producción (solo dueño/gerente)

| ID | Escenario | Tipo | Datos de Entrada | Pasos de Ejecución | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-COST-01** | Trabajador intenta ver costos | **Inválido** | Rol: trabajador | 1. Iniciar sesión como trabajador. | No aparece la pestaña "Costos" ni puede abrir `ProductionAnalyticsScreen`. |
| **CP-COST-02** | Configurar costo por hora de una máquina | **Normal** | Valor numérico ≥ 0 | 1. Escribir un número en el costo por hora de una máquina.<br>2. Salir del campo (`onBlur`). | Se guarda el valor y se usa en el cálculo de costo de producción detenida. |
| **CP-COST-03** | Costo no configurado | **Excepción** | Máquina/pieza sin tarifa capturada | 1. Entrar a Costos sin haber configurado tarifas. | El total se calcula solo con lo disponible y se indica cuántos registros quedan "sin costo configurado". |
| **CP-COST-04** | Valor inválido al capturar costo | **Inválido** | Texto no numérico o negativo | 1. Escribir un valor no numérico o negativo en una tarifa.<br>2. Salir del campo. | Alerta "Costo no válido. Captura un valor numérico igual o mayor a cero." y no se guarda. |

### 📋 Checklist de Regresión para la Fusión (ejecutar antes de dar por cerrado el merge)

| Caso de Prueba | Funcionalidad Clave | ¿Probado? | Resultado |
| :---: | :--- | :---: | :---: |
| **CP-LOG2-01** | Alta de la cuenta del dueño en primer uso | [ ] | Pendiente |
| **CP-LOG2-02** | Login de trabajador con usuario + PIN | [ ] | Pendiente |
| **CP-LOG2-03** | Login de dueño/gerente con usuario + contraseña | [ ] | Pendiente |
| **CP-LOG2-04** | Bloqueo de 30s tras 3 intentos fallidos | [ ] | Pendiente |
| **CP-EQU-01** | Crear cuenta de trabajador desde Equipo | [ ] | Pendiente |
| **CP-EQU-02** | Gerente no puede crear gerentes | [ ] | Pendiente |
| **CP-EQU-05** | Restablecer accesos sin borrar inventario/pedidos | [ ] | Pendiente |
| **CP-INV-01 a 04** | Inventario y stock crítico (sin cambios de lógica) | [ ] | Pendiente |
| **CP-MER-01 a 05** | Merma con auto-detección por SKU (ahora dentro de Inventario) | [ ] | Pendiente |
| **CP-PED-01 a 03** | Pedidos con auto-detección por SKU y recepción | [ ] | Pendiente |
| **CP-MANT-01** | Mantenimiento con reemplazo de pieza descuenta stock | [ ] | Pendiente |
| **CP-COST-01** | Trabajador no ve la pestaña de Costos | [ ] | Pendiente |
| **CP-COST-02** | Guardar costo por hora de máquina | [ ] | Pendiente |
| **CP-STO-01** | Persistencia tras cerrar y reabrir la app (ahora en SQLite) | [ ] | Pendiente |

> [!NOTE]
> Esta sección se agregó al fusionar el proyecto original con el código recuperado de la última APK (noviembre 2026). El historial de evidencia forense (APK, jadx, apktool) se archivó fuera de este repositorio en `C:\Users\ellio\boltstock-evidencia-forense`, y la documentación de un futuro backend (Supabase/PostgreSQL) vive en `docs/database/` y `supabase/` como roadmap, sin estar conectada todavía a la app.
