# Parte 2 — Recorrido por pantallas y botones

Esta parte describe la interfaz tal como la ve el usuario. Para cada pantalla se
indica qué información muestra, qué botones tiene y qué ocurre al tocarlos.

---

## 1. Estructura de navegación

La app tiene un panel principal con cuatro o cinco pestañas en la barra inferior:

| Pestaña | Visible para | Contenido |
| --- | --- | --- |
| **Inicio** | Todos | Resumen de stock, merma, pedidos, alertas y accesos rápidos. |
| **Inventario** | Todos | Stock por máquina, registro e historial de merma, historial de mantenimiento. |
| **Pedidos** | Todos | Órdenes de compra, filtros, recepción y cancelación. |
| **Costos** | Dueño y gerente | Tarifas de producción y costos de refacciones. |
| **Empresa** | Todos (con permisos según rol) | Empresa, plantas, seguridad y bloqueo. Se abre desde la cabecera. |

La pestaña **Empresa** no aparece en la barra inferior. Se abre de dos formas:

- tocando el logo **B** de la cabecera;
- tocando el ícono **⌂**.

Para regresar al panel principal desde **Empresa**, usa **Confirmar Planta e ir a
Inicio →**.

> **Nota:** al entrar a **Empresa** se abre un módulo separado. Lo más seguro es
> volver con **Confirmar Planta e ir a Inicio →** y continuar desde la barra
> inferior principal.

---

## 2. Cabecera superior

La cabecera del panel principal contiene:

| Elemento | Función |
| --- | --- |
| Logo **B** + **BOLTSTOCK** | Abre **Empresa y Plantas**. |
| Título de la página | Cambia según la pestaña: **Inicio**, **Inventario**, **Pedidos**, **Costos y Producción**. |
| Punto verde | Indicador visual de terminal en línea. No es un diagnóstico de red. |
| **⌂** | Abre **Empresa y Plantas** para cambiar de planta. |
| **Bloquear** | Cierra la sesión y vuelve al acceso. |

En la pantalla **Empresa y Plantas** la cabecera muestra el nombre de la empresa
y el botón **🔒 Bloquear**.

---

## 3. Pantalla Inicio

Es la pantalla de resumen. No modifica datos por sí misma; sirve para entrar
rápido a las áreas de trabajo.

### 3.1. Indicador de planta

En la parte superior aparece:

> **TERMINAL PLANTA: [NOMBRE DE LA PLANTA]**

Si no hay planta seleccionada, muestra **SIN PLANTA SELECCIONADA**. Para
cambiarla, usa **⌂** o **Cambiar planta industrial**.

### 3.2. Tarjetas grandes

| Tarjeta | Qué muestra | Al tocarla |
| --- | --- | --- |
| **INVENTARIO** | Total de ítems en stock y número de SKUs registrados. | Abre **Inventario**. |
| **PEDIDOS Y DESPACHO** | Número de órdenes activas en tránsito. | Abre **Pedidos**. |

### 3.3. Resumen de operación

| Métrica | Significado | Al tocarla |
| --- | --- | --- |
| **STOCK TOTAL** | Suma de todas las unidades en existencia. | Abre **Inventario** en modo stock. |
| **MERMA TOTAL** | Suma de piezas registradas como merma en todas las categorías. | Abre **Inventario** en modo merma. |
| **PEDIDOS ACTIVOS** | Pedidos en estado **En proceso**. | Abre **Pedidos** con el filtro **En proceso**. |

### 3.4. Estado taller y planta

| Métrica | Significado | Al tocarla |
| --- | --- | --- |
| **PIEZAS CRÍTICAS** | Piezas cuyo stock es menor o igual al mínimo configurado. | Abre **Inventario** en la máquina de la primera pieza crítica. |
| **EQUIPOS** | Número de máquinas registradas. | Abre **Inventario** en modo stock. |

### 3.5. Revisión inmediata sugerida

Muestra hasta tres piezas críticas con:

- nombre de la pieza;
- SKU y etiqueta de la máquina;
- stock actual y unidad.

Si no hay piezas críticas, muestra: **No hay piezas por debajo de su mínimo
registrado.**

Tocar una sugerencia abre **Inventario** en la máquina correspondiente.

### 3.6. Acciones rápidas

| Botón | Visible para | Qué hace |
| --- | --- | --- |
| **Registrar mantenimiento** | Todos | Abre la pantalla de registro de mantenimiento. |
| **Administrar equipo** | Dueño y gerente | Abre la gestión de cuentas del equipo. |
| **Credenciales del dueño** | Solo dueño | Abre la verificación de credenciales del modo local. |
| **Cambiar planta industrial** | Todos | Abre **Empresa y Plantas**. |

> **Nota:** **Credenciales del dueño** corresponde al modo local del prototipo.
> Con Supabase, la contraseña del dueño se administra desde el panel de
> Supabase. Ver Parte 1, sección 7.

---

## 4. Pantalla Inventario

Tiene tres modos, seleccionables con el control segmentado superior:

- **Stock**
- **Merma (n)**
- **Mant. (n)**

El número entre paréntesis indica la cantidad de registros de esa sección.

### 4.1. Modo Stock

Muestra las existencias por máquina.

| Elemento | Función |
| --- | --- |
| Píldoras de máquina (`MAQ-01`, etc.) | Cambian la máquina consultada. |
| Barra de máquina | Muestra nombre, detalles y número de SKUs. |
| **Todas (n)** | Muestra todas las piezas de la máquina. |
| **Críticas (n)** | Solo piezas con stock menor o igual al mínimo. |
| **Normal (n)** | Solo piezas por encima del mínimo. |
| Tarjeta de pieza | Muestra SKU, estado (**✓ NORMAL** o **● BAJO STOCK**), nombre, stock actual y mínimo. |
| **‹ Anterior** / **Siguiente ›** | Cambian de página. Se muestran dos piezas por página. |

En este modo **no se edita el stock**. Los retiros y reemplazos se registran
desde **Mantenimiento** para conservar el motivo, las horas de paro y el
responsable.

> **Importante:** el Inventario es una vista de consulta. No existe un botón para
> “sumar” o “restar” stock manualmente. El stock cambia al recibir un pedido o al
> registrar un mantenimiento con pieza reemplazada.

### 4.2. Modo Merma

Se divide en dos sub-pestañas:

- **+ Registrar merma**
- **Historial (n)**

#### Registrar merma

| Campo / botón | Función |
| --- | --- |
| Categorías | **Medidas incorrectas o tolerancia**, **Piezas rotas o dañadas**, **Faltantes o paquetes incompletos**. |
| Píldoras de máquina | Filtran las piezas disponibles de esa máquina. |
| Píldoras de pieza | Seleccionan el SKU y nombre de la pieza afectada. |
| **Cant.** | Campo numérico para la cantidad. |
| **1**, **2**, **5**, **10** | Atajos que escriben la cantidad. |
| **Motivo** | Texto obligatorio que describe el daño, la tolerancia o el faltante. |
| **+ Guardar Merma** | Guarda el registro en la categoría seleccionada. |

Al guardar:

- se valida que haya pieza, cantidad entera mayor o igual a 1 y motivo;
- el registro se guarda en Supabase;
- aparece el aviso **Merma registrada**;
- **el stock no se descuenta automáticamente**.

#### Historial

- Muestra las categorías con su conteo.
- Cada registro incluye pieza, SKU, máquina, motivo, fecha y quién lo registró.
- Se muestran tres registros por página.
- Usa **‹ Anterior** y **Siguiente ›** para navegar.

> **Nota:** las mermas no se editan ni se eliminan desde la app. Si un registro
> es incorrecto, hay que corregirlo desde la base de datos con apoyo técnico.

### 4.3. Modo Mant. (mantenimiento)

Muestra el historial de mantenimientos:

- botón **+ Registrar mantenimiento**;
- máquina y causa;
- fecha y horas detenidas;
- pieza reemplazada y cantidad;
- piezas de producción perdidas.

Se muestran tres registros por página.

Para registrar uno nuevo, usa **+ Registrar mantenimiento**. La pantalla se
explica en la Parte 3.

---

## 5. Pantalla Pedidos

### 5.1. Encabezado

Muestra:

- **GESTIÓN LOGÍSTICA**;
- **Órdenes de Taller**;
- el código del primer pedido **En proceso**, o **SIN PENDIENTES**.

### 5.2. Botones y métricas

| Elemento | Función |
| --- | --- |
| **+ Crear Nueva Orden de Pedido** | Abre el formulario de nuevo pedido. |
| **SKUs REQUERIDOS** | Número de SKUs distintos entre todos los pedidos. |
| **VOLUMEN TOTAL** | Suma de unidades de todos los pedidos. |
| **En proceso** | Filtra pedidos pendientes de recibir. |
| **Cancelados** | Filtra pedidos cancelados. |
| **Confirmados** | Filtra pedidos ya recibidos. |

### 5.3. Tarjeta de pedido

Cada tarjeta muestra:

- código (`BS-2026-###`);
- proveedor;
- estado con color: **EN PROCESO** (ámbar), **CANCELADO** (rojo), **CONFIRMADO** (verde);
- SKU, nombre y cantidad de cada ítem.

Si el pedido está **En proceso**, aparecen dos acciones:

| Botón | Qué hace |
| --- | --- |
| **✓ Confirmar recepción e ingresar a stock** | Pide confirmación y, si aceptas, marca el pedido como recibido y suma las piezas al stock. |
| **Cancelar pedido** | Pide confirmación y marca el pedido como cancelado. No mueve stock. |

Los pedidos **Confirmados** y **Cancelados** son solo de consulta. No se pueden
volver a recibir ni “descancelar” desde la app.

---

## 6. Pantalla Costos y Producción

Solo está disponible para **dueño** y **gerente**.

Si un trabajador llegara a abrirla directamente, vería:

> **Esta pantalla es exclusiva para gerentes y dueño.**

### 6.1. Métricas

| Métrica | Qué significa |
| --- | --- |
| **COSTO TOTAL CONFIGURADO** | Suma de costo de producción detenida + costo de refacciones, usando solo las tarifas capturadas. |
| **TIEMPO DETENIDO** | Suma de horas de paro de todos los mantenimientos. |
| **PIEZAS DE PRODUCCIÓN PERDIDAS** | Suma de piezas perdidas reportadas en mantenimientos. |
| **COSTO DE PRODUCCIÓN DETENIDA** | Horas detenidas × tarifa por hora de cada máquina. |
| **COSTO DE REFACCIONES** | Piezas reemplazadas × costo unitario de cada pieza. |

Debajo de cada costo aparece cuántos registros no tienen tarifa configurada.

### 6.2. Tarifas

- **COSTO DE PRODUCCIÓN POR HORA DETENIDA:** un campo por máquina.
- **COSTO UNITARIO DE PIEZAS (REFACCIONES):** un campo por pieza.

Reglas:

- los cambios se guardan al salir del campo (al perder el foco);
- un valor vacío significa **No configurado**;
- solo se aceptan números iguales o mayores a cero;
- no se asigna moneda ni tipo de cambio;
- los importes se expresan en unidades monetarias locales.

### 6.3. Registro de paros

Lista los mantenimientos con:

- máquina y causa;
- horas detenidas;
- piezas perdidas;
- refacciones reemplazadas;
- fecha y responsable.

Si no hay registros, muestra **Aún no hay registros de mantenimiento.**

---

## 7. Pantalla Empresa y Plantas

Se abre desde el logo **B**, el ícono **⌂** o **Cambiar planta industrial**.

### 7.1. Tarjeta de empresa

Muestra:

- **● EMPRESA CONFIGURADA (1 EMPRESA)**;
- nombre de la empresa;
- sector industrial;
- número de plantas y máximo permitido.

Dueño y gerente ven el enlace **Editar**. Al tocarlo aparecen:

- **NOMBRE DE LA EMPRESA**;
- **SECTOR INDUSTRIAL**;
- **Guardar Empresa**.

El trabajador solo puede consultar estos datos.

### 7.2. Plantas

Cada planta muestra:

- código (`PLT-01`, etc.);
- nombre o ubicación;
- terminal;
- insignia **✓ ACTIVA** si es la seleccionada.

| Acción | Visible para | Regla |
| --- | --- | --- |
| Tocar una planta | Todos | La selecciona como planta temporal. |
| **Editar** | Dueño y gerente | Permite cambiar nombre y código. |
| **Eliminar** | Dueño y gerente | Solo si hay más de una planta. |
| **+ Agregar Planta** | Dueño y gerente | Hasta un máximo de 3 plantas. |

Si ya hay tres plantas, la app muestra **Límite de Plantas Alcanzado (3/3)** y
explica que hay que editar o eliminar una para agregar otra.

### 7.3. Confirmar planta

El botón **Confirmar Planta e ir a Inicio →**:

1. guarda la planta seleccionada como activa;
2. muestra el aviso **Planta Configurada**;
3. regresa al panel principal.

### 7.4. Seguridad y cierre

| Botón | Visible para | Qué hace |
| --- | --- | --- |
| **🛡️ Cambiar credenciales del dueño** | Solo dueño | Abre la verificación del modo local. |
| Nota de Supabase | Solo dueño | Explica que las cuentas se administran en **Equipo → Zona de riesgo**. |
| **🔄 Restablecer Inventario de Fábrica** | Solo dueño, solo modo local | Reinicia los datos locales del prototipo. En modo nube no se muestra. |
| **🔒 Bloquear Terminal / Cerrar Sesión** | Todos | Cierra la sesión. |

> **Cuidado:** en modo nube, **Restablecer Inventario de Fábrica** está oculto a
> propósito. No borres datos desde el panel de Supabase ni reinstales la app para
> “reiniciar”: usa **Equipo → Zona de riesgo** si necesitas reiniciar los accesos.

---

## 8. Pantallas auxiliares

### 8.1. Registrar mantenimiento

Se abre desde **Inicio**, **Inventario** o el historial de mantenimiento. Está
disponible para todos los roles autenticados.

Contiene:

- selección de máquina;
- selección de pieza reemplazada (opcional);
- cantidad reemplazada;
- horas detenidas;
- producción perdida;
- motivo o trabajo realizado;
- **Guardar mantenimiento**;
- lista de registros.

El detalle paso a paso está en la Parte 3.

### 8.2. Equipo de trabajo

Se abre desde **Administrar equipo**. Solo dueño y gerente.

Permite:

- crear trabajadores;
- crear gerentes (solo dueño);
- ver las cuentas registradas;
- eliminar cuentas;
- reiniciar todos los accesos (solo dueño, modo nube).

El detalle está en la Parte 4.

### 8.3. Verificación del dueño y cambio de PIN

Pantallas del modo local:

1. **Verificación del dueño** pide usuario y contraseña del administrador.
2. Si es correcto, abre **Cuenta del dueño**.
3. **Cuenta del dueño** permite cambiar usuario/contraseña local y borrar las
   cuentas locales.

Con Supabase, estas pantallas no administran la contraseña remota. Se conservan
en la app por compatibilidad con el prototipo local.

---

## 9. Tabla rápida de botones

| Botón / control | Pantalla | Acción | Roles |
| --- | --- | --- | --- |
| **Crear cuenta del dueño** | Acceso | Crea la primera cuenta y el perfil `owner`. | Primera instalación |
| **Entrar** | Acceso | Inicia sesión. | Todos |
| **Ver** / **Ocultar** | Acceso | Muestra u oculta la contraseña. | Dueño/gerente |
| **Bloquear** | Cabecera | Cierra la sesión. | Todos |
| **⌂** | Cabecera | Abre Empresa y Plantas. | Todos |
| Logo **B** | Cabecera | Abre Empresa y Plantas. | Todos |
| **INVENTARIO** | Inicio | Abre Inventario. | Todos |
| **PEDIDOS Y DESPACHO** | Inicio | Abre Pedidos. | Todos |
| **Registrar mantenimiento** | Inicio / Inventario | Abre el registro de mantenimiento. | Todos |
| **Administrar equipo** | Inicio | Abre Equipo. | Dueño/gerente |
| **Credenciales del dueño** | Inicio | Abre verificación local. | Dueño |
| **Cambiar planta industrial** | Inicio | Abre Empresa y Plantas. | Todos |
| **Stock / Merma / Mant.** | Inventario | Cambia de sección. | Todos |
| **Todas / Críticas / Normal** | Inventario | Filtra piezas. | Todos |
| **+ Registrar merma** | Inventario | Abre el formulario de merma. | Todos |
| **Historial** | Inventario | Muestra registros de merma. | Todos |
| **+ Guardar Merma** | Inventario | Guarda una merma. | Todos |
| **+ Crear Nueva Orden de Pedido** | Pedidos | Abre el formulario de pedido. | Todos |
| **En proceso / Cancelados / Confirmados** | Pedidos | Filtra pedidos. | Todos |
| **✓ Confirmar recepción e ingresar a stock** | Pedidos | Recibe el pedido y suma stock. | Todos |
| **Cancelar pedido** | Pedidos | Cancela un pedido en proceso. | Todos |
| Campos de costo | Costos | Guardan la tarifa al salir del campo. | Dueño/gerente |
| **Editar** | Empresa | Edita empresa o planta. | Dueño/gerente |
| **Guardar Empresa** | Empresa | Guarda nombre y sector. | Dueño/gerente |
| **+ Agregar Planta** | Empresa | Crea una planta (máx. 3). | Dueño/gerente |
| **Eliminar** | Empresa | Elimina una planta (si hay más de una). | Dueño/gerente |
| **Confirmar Planta e ir a Inicio →** | Empresa | Activa la planta y regresa. | Todos |
| **Guardar mantenimiento** | Mantenimiento | Guarda el paro y descuenta piezas. | Todos |
| **Crear acceso** | Equipo | Crea trabajador o gerente. | Dueño/gerente |
| **Eliminar** | Equipo | Elimina una cuenta. | Según rol |
| **Eliminar dueño y reiniciar accesos** | Equipo | Borra todas las cuentas. | Solo dueño |

---

## 10. Cómo leer los estados

| Estado / señal | Significado |
| --- | --- |
| **✓ NORMAL** | Stock por encima del mínimo. |
| **● BAJO STOCK** | Stock igual o por debajo del mínimo. |
| **EN PROCESO** | Pedido pendiente de recepción. |
| **CONFIRMADO** | Pedido recibido; el stock ya se sumó. |
| **CANCELADO** | Pedido anulado; no mueve stock. |
| **No configurado** | Falta capturar una tarifa de costo. |
| Punto verde de la cabecera | Indicador visual; no garantiza que haya internet. |
