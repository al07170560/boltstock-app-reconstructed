# Anexo — Guion de demostración

Recorrido sugerido para presentar BoltStock Industrial en 10 a 15 minutos. Está
pensado para una demo con datos reales o de prueba, sin borrar información.

---

## 1. Antes de empezar

Verifica:

- [ ] APK 1.0.4 instalado y abierto.
- [ ] Sesión de dueño activa.
- [ ] Al menos una planta seleccionada.
- [ ] Inventario con piezas y algún SKU real anotado.
- [ ] Al menos una cuenta de trabajador creada y su PIN a la mano.
- [ ] Un pedido **En proceso** para demostrar la recepción.
- [ ] Tarifas de costo capturadas en al menos una máquina y una pieza.
- [ ] Internet estable.

No ejecutes **Zona de riesgo** durante la demo. Borra todas las cuentas y
obligaría a crear un dueño nuevo en vivo.

---

## 2. Guion minuto a minuto

### 0:00–1:30 — Contexto

Di:

> “BoltStock Industrial es una app Android para controlar inventario, pedidos,
> mermas, mantenimiento y costos de una planta. Trabaja contra Supabase: las
> cuentas y los datos se comparten entre dispositivos. Tiene tres roles: dueño,
> gerente y trabajador.”

Muestra la pantalla de acceso y los dos modos:

- **Trabajador:** usuario + PIN.
- **Dueño / Gerente:** correo + contraseña.

### 1:30–3:00 — Inicio

1. Entra como dueño.
2. Señala la planta activa.
3. Muestra **STOCK TOTAL**, **MERMA TOTAL** y **PEDIDOS ACTIVOS**.
4. Muestra **PIEZAS CRÍTICAS** y la lista de revisión inmediata.
5. Explica que las tarjetas son accesos rápidos.

Frase:

> “Inicio no captura datos: resume el estado y lleva a la operación.”

### 3:00–4:30 — Inventario y merma

1. Abre **Inventario → Stock**.
2. Cambia de máquina.
3. Alterna **Todas / Críticas / Normal**.
4. Señala **✓ NORMAL** y **● BAJO STOCK**.
5. Abre **Merma → + Registrar merma**.
6. Registra una merma de prueba con cantidad 1 y motivo “Demostración”.
7. Muestra que el stock **no** cambia.
8. Abre **Historial** y muestra el registro.

Frase:

> “La merma deja constancia de la pérdida, pero no descuenta inventario. Para
> descontar una pieza retirada se usa Mantenimiento.”

### 4:30–6:30 — Pedido y recepción

1. Abre **Pedidos**.
2. Toca **+ Crear Nueva Orden de Pedido**.
3. Selecciona un SKU real de las sugerencias.
4. Ajusta la cantidad con **+5**.
5. Elige un tamaño y muestra el proveedor asignado.
6. Usa **+7 días** para la fecha.
7. Toca **Generar Orden de Despacho →**.
8. Muestra el pedido **En proceso**.
9. Toca **✓ Confirmar recepción e ingresar a stock** y confirma.
10. Vuelve a **Inventario** y muestra el stock incrementado.

Frase:

> “La recepción es atómica: suma stock y marca el pedido como confirmado en una
> sola operación. Si se reintenta, no duplica.”

### 6:30–8:30 — Mantenimiento y costos

1. Abre **Inventario → Mant. → + Registrar mantenimiento**.
2. Elige la máquina.
3. Elige una pieza y cantidad 1.
4. Escribe `0.5` horas, 0 piezas perdidas y motivo “Demostración”.
5. Guarda y muestra que el stock bajó.
6. Ve a **Inicio → Registrar mantenimiento** si quieres mostrar el otro acceso.
7. Abre la pestaña **Costos**.
8. Muestra las métricas y las tarifas.
9. Explica que los costos solo los ven dueño y gerente.

Frase:

> “El mantenimiento sí descuenta la refacción reemplazada. Con las tarifas, la
> app calcula costo de paro y costo de refacciones, sin inventar moneda.”

### 8:30–10:30 — Equipo y roles

1. Ve a **Inicio → Administrar equipo**.
2. Muestra la lista: dueño, gerente y trabajadores.
3. Crea un trabajador de demostración con usuario y PIN.
4. Bloquea la sesión.
5. Entra como ese trabajador.
6. Muestra que **Costos** no aparece y que **Administrar equipo** no aparece.
7. Entra a **Inventario** y **Pedidos** para mostrar que sí puede operar.
8. Bloquea y vuelve a entrar como dueño.

Frase:

> “El rol no solo oculta botones: Supabase aplica RLS y rechaza operaciones que
> el rol no permite.”

### 10:30–12:00 — Empresa y plantas

1. Abre **Empresa** con **⌂**.
2. Muestra la empresa, el sector y las plantas.
3. Señala **✓ ACTIVA**.
4. Muestra **Editar** y **+ Agregar Planta** (sin guardar cambios si no quieres).
5. Muestra el límite de 3 plantas.
6. Vuelve con **Confirmar Planta e ir a Inicio →**.

### 12:00–13:00 — Sincronización y cierre

1. Muestra que los cambios hechos se ven al volver a entrar.
2. Explica que Supabase es la fuente de verdad.
3. Menciona las limitaciones principales:
   - requiere internet;
   - no hay cola offline;
   - no hay reportes;
   - no se edita el historial;
   - el inventario no se separa por planta.
4. Bloquea la sesión.

Frase de cierre:

> “La app cubre la operación diaria y la administración de accesos. Lo que no
> cubre se resuelve en Supabase o queda como trabajo futuro.”

---

## 3. Preguntas que suelen hacer

**¿Dónde se guardan los datos?**
En Supabase. La app tiene una caché local para consulta.

**¿Qué pasa si no hay internet?**
No se pueden registrar operaciones. No hay cola de reintentos.

**¿Un trabajador puede ver los costos?**
No. Ni en la interfaz ni en la API.

**¿Cómo se crea un gerente?**
Solo el dueño, desde **Equipo**.

**¿Cómo se recupera un PIN?**
Eliminando y recreando la cuenta del trabajador.

**¿Se puede cambiar al dueño?**
Sí, con **Zona de riesgo**, que borra todas las cuentas y conserva la operación.

**¿Se puede exportar a Excel?**
No desde la app. Se consulta en Supabase o con herramientas externas.

**¿Cuántas plantas soporta?**
Tres.

**¿Por qué la merma no baja el stock?**
Porque es un registro de calidad; el retiro real se registra en mantenimiento.

---

## 4. Qué no hacer en la demo

- No ejecutes **Eliminar dueño y reiniciar accesos**.
- No borres cuentas reales.
- No muestres contraseñas, PIN, tokens ni el panel de Supabase con datos
  sensibles.
- No registres mantenimientos con piezas que no existan.
- No prometas funciones que no están en esta versión (reportes, offline,
  notificaciones, multiempresa).
- No recibas un pedido con SKU no catalogado: la operación se rechazará.

---

## 5. Cierre de la demo

Checklist final:

- [ ] Se explicaron los tres roles.
- [ ] Se mostró al menos una operación de cada tipo.
- [ ] Se mostró que el trabajador no ve costos.
- [ ] Se mostró la sincronización al volver a entrar.
- [ ] Se mencionaron los límites con honestidad.
- [ ] La sesión quedó bloqueada.
- [ ] No se borraron datos reales.
