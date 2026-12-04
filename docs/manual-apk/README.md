# Manual de uso — BoltStock Industrial

| | |
| --- | --- |
| **Versión documentada** | 1.0.4 (versionCode 4) |
| **Aplicación** | BoltStock Industrial |
| **Paquete Android** | `com.al07170560.boltstockindustrial` |
| **Última actualización del manual** | 3 de diciembre de 2026 |

Este manual explica, paso a paso, cómo instalar y usar la aplicación, qué hace cada
pantalla y cada botón, qué puede y qué no puede hacer cada rol, y cómo se reflejan
los cambios en Supabase.

Está escrito para tres públicos:

- **Dueño o gerente:** instalación, alta de cuentas, operación completa y
  administración del equipo.
- **Trabajador:** inicio de sesión con PIN y operaciones permitidas.
- **Administrador técnico:** sincronización, seguridad, límites y solución de
  problemas.

---

## Contenido del manual

| Parte | Archivo | Qué encontrarás |
| --- | --- | --- |
| 1 | [Instalación y acceso](01_instalacion_y_acceso.md) | Requisitos, instalación como actualización, primer arranque, creación del dueño, inicio de sesión y bloqueo. |
| 2 | [Recorrido por pantallas y botones](02_pantallas_y_botones.md) | Inicio, Inventario, Pedidos, Costos, Empresa, cabecera y barra inferior. Qué hace cada botón. |
| 3 | [Operaciones paso a paso](03_operaciones_paso_a_paso.md) | Crear y recibir pedidos, cancelar, registrar mermas, registrar mantenimiento y capturar costos. |
| 4 | [Equipo, roles y permisos](04_equipo_roles_y_permisos.md) | Dueño, gerente y trabajador; crear y eliminar cuentas; PIN; Zona de riesgo; qué ve cada rol. |
| 5 | [Sincronización, seguridad y límites](05_sincronizacion_seguridad_y_limites.md) | Qué se guarda en Supabase, cuándo se sincroniza, comportamiento sin internet, seguridad y alcance real. |
| 6 | [Problemas frecuentes y glosario](06_problemas_y_glosario.md) | Mensajes de error, soluciones, comprobaciones y glosario de términos. |
| Anexo | [Guion de demostración](07_guion_de_demostracion.md) | Recorrido de 10 a 15 minutos para presentar la app. |

---

## Ruta rápida: de cero a operar

1. Instala el APK **sin desinstalar** la versión anterior. Se instala como
   actualización y conserva los datos locales.
2. Abre la app. Si no hay cuentas, verás la pestaña **Crear cuenta**.
3. Crea la cuenta del dueño con nombre, correo, usuario y contraseña de 8
   caracteres como mínimo.
4. La app entra directamente al panel **Inicio**.
5. Revisa la planta activa con el ícono **⌂** o tocando el logo **B**.
6. Crea las cuentas del equipo en **Administrar equipo**.
7. Registra pedidos en **Pedidos** y confírmalos al recibir la mercancía.
8. Registra mermas y mantenimientos desde **Inventario**.
9. Captura costos en la pestaña **Costos** (solo dueño y gerente).
10. Al terminar el turno, usa **Bloquear** para cerrar la sesión.

> **Regla de oro:** Supabase es la fuente de verdad. La app necesita internet para
> iniciar sesión y para guardar operaciones. La copia local sirve como caché de
> lectura, no como una segunda base de datos independiente.

---

## Mapa general de la aplicación

```text
┌─────────────────────────────────────────────────────────────┐
│ BoltStock Industrial                                        │
│                                                             │
│  Inicio ──────► resumen, alertas y accesos rápidos          │
│  Inventario ──► stock, merma e historial de mantenimiento   │
│  Pedidos ─────► órdenes de compra y recepción               │
│  Costos ──────► tarifas y costo de paros (dueño/gerente)    │
│  Empresa ─────► empresa, plantas y cierre de sesión         │
│                                                             │
│  Pantallas auxiliares:                                      │
│  • Equipo            (dueño/gerente)                        │
│  • Mantenimiento     (todos los roles)                      │
│  • Supervisor        (solo dueño, modo local)               │
│  • CambiarPIN        (solo dueño, modo local)               │
└─────────────────────────────────────────────────────────────┘
```

La barra inferior muestra **Inicio**, **Inventario**, **Pedidos** y, solo para
dueño y gerente, **Costos**. La pantalla **Empresa** se abre desde la cabecera,
no desde la barra inferior.

---

## Convenciones usadas en este manual

- Los nombres de botones y pestañas se escriben **en negrita** y tal como
  aparecen en la app: **Crear cuenta**, **Entrar**, **Bloquear**, **Guardar
  merma**, etc.
- `Dueño`, `Gerente` y `Trabajador` son los tres roles reales de la aplicación.
- Los avisos importantes se marcan con `> **Nota:**`.
- Las advertencias que pueden provocar pérdida de acceso se marcan con
  `> **Cuidado:**`.
- Las limitaciones conocidas se documentan como tales; no se presentan como
  funciones disponibles.

---

## Alcance del manual

Este documento cubre **el uso de la app instalada**. No sustituye a:

- la documentación de base de datos del proyecto (`docs/database/`);
- la guía de compilación del APK;
- la administración avanzada del panel de Supabase.

Cuando una tarea solo puede hacerse desde el panel de Supabase, el manual lo
indica expresamente.

---

## Documentos relacionados

- [`../database/05_matriz_permisos.md`](../database/05_matriz_permisos.md) —
  matriz técnica de permisos por tabla.
- [`../database/07_guia_despliegue.md`](../database/07_guia_despliegue.md) —
  despliegue de la base de datos.
- [`../../BITACORA_Y_CASOS_DE_PRUEBA_BOLTSTOCK.md`](../../BITACORA_Y_CASOS_DE_PRUEBA_BOLTSTOCK.md)
  — bitácora y casos de prueba del proyecto.
