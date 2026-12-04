# Parte 3 — Operaciones paso a paso

Esta parte explica las tareas diarias: pedidos, recepción, cancelación, mermas,
mantenimiento, costos y gestión de plantas. Cada operación indica qué se guarda,
qué cambia en el inventario y qué errores pueden aparecer.

---

## 1. Ciclo de vida de un pedido

```text
Crear orden
   │
   ▼
En proceso ──────► Cancelar ──────► Cancelado
   │
   │ Confirmar recepción
   ▼
Confirmado (stock sumado)
```

- **En proceso:** el pedido existe, pero el stock todavía no cambia.
- **Confirmado:** la mercancía se recibió y las cantidades se sumaron al stock.
- **Cancelado:** el pedido se anuló y no mueve inventario.

Un pedido confirmado o cancelado ya no se puede modificar desde la app.

---

## 2. Crear una orden de pedido

### 2.1. Abrir el formulario

1. Entra a **Pedidos** desde la barra inferior o desde la tarjeta **PEDIDOS Y
   DESPACHO** de Inicio.
2. Toca **+ Crear Nueva Orden de Pedido**.
3. Se abre el formulario **Nueva Orden de Pedido**.

### 2.2. Campos

| Campo | Cómo se usa |
| --- | --- |
| **CÓDIGO DE LA PIEZA (SKU)** | Escribe el código o toca una sugerencia de las piezas ya registradas. |
| **Códigos registrados en planta** | Lista horizontal de SKUs existentes. Al tocar uno, se copia al campo. |
| **NOMBRE DE LA PIEZA (AUTO-ASIGNADO)** | Se completa solo si el SKU existe. Si no existe, avisa que se registrará como ítem nuevo. |
| **CANTIDAD A ORDENAR** | Valor inicial 10. Los botones **-5** y **+5** ajustan de cinco en cinco. También se puede escribir si el campo lo permite. |
| **TAMAÑO Y PROVEEDOR** | **Pequeña**, **Mediana** o **Grande**. El proveedor se asigna automáticamente. |
| **FECHA DE LLEGADA** | Atajos **+3 días**, **+7 días**, **+15 días**, o captura manual **DÍA / MES / AÑO**. |
| **Generar Orden de Despacho →** | Crea la orden. |

### 2.3. Proveedor automático

| Tamaño | Proveedor asignado |
| --- | --- |
| Pequeña | Proveedor de Piezas Pequeñas |
| Mediana | Proveedor de Piezas Medianas |
| Grande | Proveedor de Piezas Grandes |

No se elige proveedor manualmente: se deriva del tamaño de la pieza.

### 2.4. Reglas de validación

La app no crea la orden si:

- el código está vacío;
- la cantidad es menor o igual a cero;
- no se eligió tamaño;
- la fecha no es válida (día/mes/año reales, año entre 2024 y 2100).

Además, la fecha debe existir en el calendario. Por ejemplo, `31/02/2026` se
rechaza.

### 2.5. Qué ocurre al crear

- Se genera un código con el formato **`BS-2026-###`**. Los tres dígitos son
  aleatorios, no consecutivos.
- El estado inicial es **En proceso**.
- Se guarda la orden y su única línea de detalle en Supabase.
- La lista de **Pedidos** se actualiza.
- No se modifica el stock todavía.

### 2.6. SKU existente y SKU nuevo

**Si el SKU ya existe:**

- la app muestra nombre, máquina, stock y tamaño de la pieza;
- al elegir un tamaño, también se actualiza la clasificación de esa pieza en el
  catálogo;
- el pedido queda vinculado a la pieza por su identificador.

**Si el SKU no existe:**

- la app muestra un aviso de que se registrará como ítem nuevo;
- el nombre temporal será `Pieza Industrial (SKU)`;
- el pedido se crea igual, pero la línea queda sin pieza vinculada.

> **Cuidado:** en modo Supabase, un pedido con SKU no catalogado **no se puede
> recibir** hasta que la pieza exista en el catálogo. La función de recepción
> exige una pieza inequívoca para no inventar registros. Esta versión de la app
> no tiene una pantalla de catálogo; la pieza debe darse de alta o vincularse
> desde Supabase con apoyo del administrador.

### 2.7. Una orden, una pieza

El formulario crea **una línea por orden**. Si necesitas pedir varias piezas,
crea una orden por cada SKU. La base de datos admite varias líneas, pero la
interfaz actual solo captura una.

---

## 3. Recibir un pedido

### 3.1. Cuándo usarlo

Cuando la mercancía llega físicamente a la planta.

### 3.2. Pasos

1. Abre **Pedidos**.
2. Mantén el filtro **En proceso**.
3. Localiza la orden por su código o proveedor.
4. Toca **✓ Confirmar recepción e ingresar a stock**.
5. Aparece el mensaje:

   > **¿Marcar `BS-2026-###` como recibido e ingresar sus piezas al stock?**

6. Toca **Ingresar stock**.

### 3.3. Qué ocurre

En una sola transacción:

- se suman las cantidades recibidas al stock de cada pieza;
- el pedido pasa a **Confirmado**;
- se registra la fecha de recepción;
- la lista de pedidos y el inventario se actualizan;
- otros dispositivos reciben el cambio por sincronización.

### 3.4. Reintentos seguros

La recepción es idempotente:

- si el pedido ya estaba **Confirmado**, no se vuelve a sumar el stock;
- si ya estaba **Cancelado**, tampoco se modifica;
- si tocas dos veces o se corta la conexión después de confirmar, no se duplica
  la entrada.

### 3.5. Errores frecuentes

| Mensaje / situación | Causa | Solución |
| --- | --- | --- |
| **No se pudo recibir** | Fallo de red o de permisos. | Verifica internet y vuelve a intentar. |
| **No se puede confirmar: hay líneas sin una pieza catalogada…** | El SKU del pedido no existe en el catálogo. | Da de alta o vincula la pieza desde Supabase; después confirma. |
| **No se encontró el pedido indicado** | El pedido se eliminó o no está en la empresa. | Actualiza la lista y vuelve a abrir. |
| El pedido desaparece de **En proceso** | Ya fue confirmado o cancelado. | Búscalo en **Confirmados** o **Cancelados**. |

---

## 4. Cancelar un pedido

### 4.1. Cuándo usarlo

Cuando el pedido ya no se va a recibir: se canceló con el proveedor, se capturó
por error o cambió la necesidad.

### 4.2. Pasos

1. Abre **Pedidos**.
2. Filtra **En proceso**.
3. En la tarjeta, toca **Cancelar pedido**.
4. Confirma con **Cancelar pedido** en el diálogo.

### 4.3. Qué ocurre

- el estado cambia a **Cancelado**;
- se registra la fecha de cancelación;
- no se mueve stock;
- el pedido queda visible en el filtro **Cancelados**;
- no se puede reactivar desde la app.

> **Nota:** cancelar es definitivo. Si necesitas el mismo pedido otra vez, crea
> una orden nueva.

---

## 5. Registrar una merma

### 5.1. Qué es una merma

Es una pieza que se pierde o no cumple especificaciones, pero **no se descuenta
del stock**. La merma es un registro de calidad/pérdida, no un movimiento de
inventario.

### 5.2. Cuándo usarlo

- piezas rotas o dañadas;
- piezas fuera de medida o tolerancia;
- faltantes o paquetes incompletos.

### 5.3. Pasos

1. Abre **Inventario**.
2. Toca el segmento **Merma (n)**.
3. Asegúrate de estar en **+ Registrar merma**.
4. Elige la categoría:
   - **Medidas incorrectas o tolerancia**;
   - **Piezas rotas o dañadas**;
   - **Faltantes o paquetes incompletos**.
5. Elige la máquina.
6. Elige la pieza afectada.
7. Escribe la cantidad o usa **1**, **2**, **5** o **10**.
8. Escribe el motivo. Es obligatorio.
9. Toca **+ Guardar Merma**.

### 5.4. Validaciones

No se guarda si:

- no hay pieza seleccionada;
- la cantidad no es un entero mayor o igual a 1;
- el motivo está vacío.

### 5.5. Qué ocurre

- el registro se guarda en Supabase;
- aparece **Merma registrada**;
- el contador de merma aumenta;
- el historial de esa categoría muestra el registro;
- **el stock no cambia**.

### 5.6. Historial

En **Historial (n)** puedes:

- filtrar por categoría;
- ver pieza, SKU, máquina, motivo, fecha y responsable;
- navegar de tres en tres.

Los registros no se editan ni se eliminan desde la app.

### 5.7. Diferencia clave: merma vs. mantenimiento

| Concepto | ¿Descuenta stock? | Uso |
| --- | --- | --- |
| **Merma** | No | Registrar pérdida o defecto de calidad. |
| **Mantenimiento con pieza reemplazada** | Sí | Registrar una pieza que se retiró y se sustituyó. |

Si una pieza se retiró de la máquina y se reemplazó, usa **Mantenimiento**. Si
llegó rota o no cumple medidas y solo quieres dejar constancia, usa **Merma**.

---

## 6. Registrar un mantenimiento

### 6.1. Cuándo usarlo

- mantenimiento preventivo;
- reparación;
- cambio de pieza;
- inspección con paro de máquina.

### 6.2. Abrir la pantalla

Desde cualquiera de estos accesos:

- **Inicio → Registrar mantenimiento**;
- **Inventario → + Registrar mantenimiento**;
- **Inventario → Mant. → + Registrar mantenimiento**.

### 6.3. Campos

| Campo | Obligatorio | Detalle |
| --- | --- | --- |
| **MÁQUINA** | Sí | Selecciona la máquina mediante sus píldoras. |
| **PIEZA REEMPLAZADA (OPCIONAL)** | No | Puede ser **Sin pieza retirada / solo inspección** o una pieza de la máquina. |
| **CANTIDAD REEMPLAZADA** | Solo si hay pieza | Se habilita al elegir una pieza. |
| **TIEMPO DETENIDO (HORAS)** | Sí | Puede ser `0` si no hubo paro. Acepta decimales, por ejemplo `1.5`. |
| **PRODUCCIÓN PERDIDA (PIEZAS, OPCIONAL)** | No | Número entero de piezas que se dejaron de producir. |
| **MOTIVO / TRABAJO REALIZADO** | Sí si hay reemplazo | Describe el mantenimiento, la reparación o el cambio. |
| **Guardar mantenimiento** | — | Guarda el registro. |

### 6.4. Reglas de validación

No se guarda si:

- no se indica el tiempo detenido;
- el tiempo es negativo o no es numérico;
- la cantidad reemplazada no es un entero mayor o igual a cero;
- las piezas perdidas no son un entero mayor o igual a cero;
- la cantidad a reemplazar supera el stock disponible;
- se eligió una pieza pero la cantidad es cero;
- hay reemplazo y el motivo está vacío.

### 6.5. Qué ocurre

- se crea el registro de mantenimiento;
- si hay pieza reemplazada, **se descuenta del stock**;
- se actualizan las métricas de horas, piezas perdidas y refacciones;
- el historial muestra el registro;
- el costo se calcula si hay tarifas configuradas.

### 6.6. Diferencia entre “sin pieza” y “con pieza”

| Selección | Efecto |
| --- | --- |
| **Sin pieza retirada / solo inspección** | No descuenta stock. Puede registrar horas y producción perdida. |
| **Pieza + cantidad** | Descuenta esa cantidad del stock de la pieza. |

> **Cuidado:** el descuento de stock es real. No registres un mantenimiento con
> pieza si la refacción no se retiró físicamente.

---

## 7. Capturar costos

### 7.1. Quién puede

Solo **dueño** y **gerente**. La pestaña **Costos** no aparece para trabajadores.

### 7.2. Pasos

1. Abre la pestaña **Costos**.
2. En **COSTO DE PRODUCCIÓN POR HORA DETENIDA**, escribe la tarifa de cada
   máquina.
3. En **COSTO UNITARIO DE PIEZAS (REFACCIONES)**, escribe el costo de cada
   pieza.
4. Sal del campo para guardar. No hay botón “Guardar”.
5. Revisa las métricas superiores.

### 7.3. Reglas

- valor vacío = **No configurado**;
- solo números mayores o iguales a cero;
- no se elige moneda;
- no hay conversión de divisas;
- los importes se muestran en formato local;
- el total solo suma los conceptos que tengan tarifa.

### 7.4. Ejemplo de cálculo

Datos:

- máquina `MAQ-01` con tarifa de 250 por hora;
- pieza `SKU-7742` con costo unitario de 40;
- mantenimiento: 1.5 horas detenidas, 2 piezas reemplazadas, 5 piezas de
  producción perdidas.

Cálculo:

- costo de producción detenida = 1.5 × 250 = **375**;
- costo de refacciones = 2 × 40 = **80**;
- costo total configurado = **455**.

Las 5 piezas perdidas se muestran como cantidad, pero no se convierten
automáticamente a dinero porque no existe una tarifa por pieza producida.

---

## 8. Gestionar la empresa y las plantas

### 8.1. Editar la empresa

1. Abre **Empresa y Plantas** con **⌂** o el logo **B**.
2. Toca **Editar**.
3. Cambia **NOMBRE DE LA EMPRESA** y/o **SECTOR INDUSTRIAL**.
4. Toca **Guardar Empresa**.

Solo dueño y gerente ven **Editar**.

### 8.2. Agregar una planta

1. Baja hasta **Agregar Nueva Planta**.
2. Escribe el nombre o ubicación.
3. Escribe un código opcional, por ejemplo `PLT-03-MTY`.
4. Toca **+ Agregar Planta**.

Reglas:

- máximo 3 plantas por empresa;
- el código se guarda en mayúsculas;
- si no se escribe código, la app genera uno;
- la planta nueva se selecciona automáticamente.

### 8.3. Editar una planta

1. Toca **Editar** en la tarjeta de la planta.
2. Cambia nombre y/o código.
3. Toca **Guardar**.
4. Usa **Cancelar** para descartar.

### 8.4. Eliminar una planta

1. Toca **Eliminar** en la tarjeta.
2. Confirma la eliminación.

No se puede eliminar la única planta de la empresa.

### 8.5. Cambiar la planta activa

1. Toca la tarjeta de la planta deseada.
2. Verifica que aparezca **✓ ACTIVA**.
3. Toca **Confirmar Planta e ir a Inicio →**.

---

## 9. Flujos de trabajo recomendados

### 9.1. Al recibir mercancía

1. Cuenta físicamente las piezas.
2. Abre el pedido en **Pedidos → En proceso**.
3. Confirma la recepción solo si la cantidad coincide.
4. Si hay diferencias, registra la merma correspondiente y documenta el faltante.
5. Verifica el stock en **Inventario**.

### 9.2. Al detectar una pieza defectuosa

1. Si la pieza sigue en inventario y solo quieres dejar constancia: **Merma**.
2. Si la pieza se retiró de la máquina y se cambió: **Mantenimiento** con pieza
   reemplazada.
3. Si además hubo paro, registra las horas y la producción perdida.

### 9.3. Al cierre de turno

1. Revisa **Inicio** para detectar piezas críticas.
2. Confirma que no queden pedidos recibidos sin registrar.
3. Captura los mantenimientos del día.
4. Revisa **Costos** si eres dueño o gerente.
5. Bloquea la sesión.

### 9.4. Al inicio de mes

1. Revisa las tarifas de **Costos**.
2. Revisa las plantas activas.
3. Revisa las cuentas del equipo y desactiva/elimina las que ya no se usen.
4. Exporta o respalda la información desde Supabase si tu proceso lo requiere.

---

## 10. Lo que la app no hace

Para evitar expectativas incorrectas:

- no permite editar ni eliminar pedidos, mermas o mantenimientos;
- no permite ajustar stock manualmente;
- no tiene pantalla para crear máquinas o piezas de catálogo;
- no permite agregar varias piezas en una sola orden desde la interfaz;
- no elige proveedor manualmente;
- no maneja moneda, tipo de cambio ni impuestos;
- no genera reportes en PDF ni exportaciones;
- no envía notificaciones push;
- no tiene cola de operaciones sin conexión;
- no permite recuperar o cambiar el PIN de un trabajador desde la app;
- no permite cambiar la contraseña del dueño en Supabase desde la app.

Las alternativas para cada limitación se explican en la Parte 6.
