# 08. Informe para el profesor

**Proyecto:** BoltStock Industrial (`recovered-apk`)
**Tema:** Diseño de base de datos PostgreSQL/Supabase
**Fecha:** 30 de noviembre de 2026
**Estado:** preparado, **sin ejecutar**

---

## 1. Qué se solicita

Se solicita la revisión y aprobación del diseño de base de datos para el proyecto BoltStock Industrial, antes de aplicar cualquier cambio en un proyecto de Supabase.

La entrega incluye:

- Análisis del estado actual de la app.
- Modelo entidad-relación.
- Diccionario de datos.
- Reglas de integridad.
- Matriz de permisos con RLS.
- Plan de pruebas.
- Guía de despliegue.
- Migraciones SQL preparadas.
- Scripts administrativos separados de las migraciones.

---

## 2. Punto de partida

La aplicación ya tenía una base local SQLite con 9 tablas de dominio y una tabla interna `app_state` (ver `src/database/schema.sql` y `src/database/README.md`).

Esa base funcionaba para el prototipo, pero no ofrecía:

- Autenticación administrada por un servidor.
- Separación real entre roles.
- Protección de costos a nivel de fila.
- Restricciones de negocio aplicadas fuera de la interfaz.

El diseño propuesto conserva la funcionalidad actual y refuerza esas áreas.

---

## 3. Qué se entregó

| Entregable | Ubicación |
| --- | --- |
| Análisis y alcance | `docs/database/01_analisis.md` |
| Modelo entidad-relación | `docs/database/02_modelo_entidad_relacion.md` |
| Diagrama Mermaid | `docs/database/diagrama_er.mmd` |
| Diagrama SVG | `docs/database/diagrama_er.svg` |
| Diccionario de datos | `docs/database/03_diccionario_datos.md` |
| Integridad referencial | `docs/database/04_integridad_referencial.md` |
| Matriz de permisos | `docs/database/05_matriz_permisos.md` |
| Plan de pruebas | `docs/database/06_plan_pruebas.md` |
| Guía de despliegue | `docs/database/07_guia_despliegue.md` |
| Este informe | `docs/database/08_informe_profesor.md` |
| Configuración de Supabase CLI | `supabase/config.toml` |
| Migración 01: esquema | `supabase/migrations/20261130120000_01_schema.sql` |
| Migración 02: restricciones e índices | `supabase/migrations/20261130120100_02_constraints_indexes.sql` |
| Migración 03: autenticación y reglas | `supabase/migrations/20261130120200_03_auth_profiles.sql` |
| Migración 04: RLS y permisos | `supabase/migrations/20261130120300_04_rls_permissions.sql` |
| Migración 05: catálogo inicial | `supabase/migrations/20261130120400_05_initial_data.sql` |
| Migración 06: confirmación atómica de pedidos | `supabase/migrations/20261201090000_06_recepcion_pedido.sql` |
| Migración 07: corrección de fn_proteger_perfil | `supabase/migrations/20261201100000_07_fix_proteger_perfil.sql` |
| Seed vacío e intencional | `supabase/seed.sql` |
| Prueba de estructura | `supabase/tests/01_esquema_test.sql` |
| Prueba de integridad | `supabase/tests/02_integridad_test.sql` |
| Prueba de RLS | `supabase/tests/03_rls_test.sql` |
| Creación de usuarios demo | `scripts/database/01_crear_usuarios_prueba.mjs` |
| Perfiles y datos demo | `scripts/database/02_perfiles_y_datos_prueba.sql` |
| Verificación previa | `scripts/database/03_verificacion_previa.sql` |
| Limpieza de datos demo | `scripts/database/04_limpiar_datos_prueba.sql` |
| Validación estática | `scripts/database/validar_estatico.mjs` |
| Plantilla de variables | `.env.example` |

---

## 4. Decisiones que conviene revisar

| Decisión | Por qué | Archivo |
| --- | --- | --- |
| Una sola empresa | La app actual no tiene multiempresa. | `01_analisis.md` |
| `perfiles` enlazada a `auth.users` | No se guardan contraseñas ni PIN en la base. | `03_diccionario_datos.md` |
| Costos en tablas aparte | RLS filtra filas, no columnas. | `04_integridad_referencial.md` |
| `RESTRICT` en datos con historial | Evita perder mermas, mantenimientos o pedidos. | `04_integridad_referencial.md` |
| `app_state` no se migra | Es persistencia de interfaz, no un dato de negocio. | `01_analisis.md` |
| 11 tablas en PostgreSQL | 9 de dominio + 2 de costos. | `02_modelo_entidad_relacion.md` |
| PIN del trabajador pendiente | Supabase Auth no maneja PIN de 4 a 6 dígitos. | `01_analisis.md` |
| Sin Storage | No se identificaron archivos subidos por el usuario. | `01_analisis.md` |

---

## 5. Reglas de negocio que la base garantiza

1. Una sola empresa.
2. Entre 1 y 3 plantas por empresa (con bloqueo para concurrencia).
3. Código y terminal de planta únicos.
4. SKU, tag, código de pedido y nombre de usuario únicos.
5. Stock y stock mínimo nunca negativos.
6. Stock negativo, cantidades cero y costos negativos rechazados.
7. Merma solo en las tres categorías existentes.
8. Pedido solo en `En proceso`, `Confirmado` o `Cancelado`.
9. Un pedido cerrado no se reabre.
10. Un pedido confirmado tiene fecha de recepción; uno cancelado tiene fecha de cancelación.
11. Solo un dueño por empresa.
12. Un usuario no puede autoascenderse de rol.
13. Un trabajador solo puede cambiar el stock de una pieza.
14. Un trabajador no puede leer costos.
15. Un trabajador solo registra mermas y mantenimientos a su nombre.
16. La pieza de un mantenimiento debe pertenecer a la máquina intervenida.
17. La desactivación de un perfil revoca su acceso operativo sin borrar su historial.

---

## 6. Lo que NO se ejecutó

Para cumplir la instrucción de no modificar nada sin aprobación:

- ❌ No se creó un proyecto remoto en Supabase.
- ❌ No se ejecutó `supabase link`.
- ❌ No se ejecutó `supabase db push`.
- ❌ No se ejecutó `supabase db reset` sobre un proyecto real.
- ❌ No se aplicaron migraciones ni RLS.
- ❌ No se crearon usuarios, contraseñas, buckets ni funciones desplegadas.
- ❌ No se cargaron datos demo en ningún proyecto.
- ❌ No se modificó la app para usar Supabase.
- ❌ No se agregó `supabase` a `package.json`.

Todo el SQL está escrito y revisado, pero **no ejecutado**.

---

## 7. Verificación realizada

### 7.1. Validación estática

```powershell
node scripts/database/validar_estatico.mjs
```

Comprueba, sin conectarse a una base:

- 7 migraciones con nombres y orden correctos.
- Las 11 tablas están creadas.
- Las 11 tablas tienen RLS y al menos una política.
- Las políticas apuntan a tablas existentes.
- `perfiles` referencia `auth.users`.
- No se inserta directamente en `auth.users`.
- `seed.sql` no carga datos automáticamente.
- `config.toml` exige GRANT explícito y no ejecuta el seed.
- Existen los 8 documentos, los 3 archivos de prueba y los diagramas.
- No hay llaves o tokens con aspecto real.
- Los paréntesis del SQL están balanceados.

**Resultado:** todas las comprobaciones pasan; 0 errores.

> Esta validación **no** demuestra que PostgreSQL acepte el SQL ni que RLS funcione. Eso requiere ejecutar las pruebas en una base desechable.

### 7.2. Verificación pendiente

| Verificación | Cuándo |
| --- | --- |
| Aplicar migraciones en local | Después de la aprobación |
| Ejecutar `01_esquema_test.sql` | Después de aplicar |
| Ejecutar `02_integridad_test.sql` | Después de aplicar |
| Ejecutar `03_rls_test.sql` | Después de crear usuarios demo |
| Probar la app contra Supabase | Etapa posterior |

---

## 8. Riesgos y limitaciones

| Riesgo | Estado |
| --- | --- |
| El SQL no se ha ejecutado todavía | Se mitiga con las pruebas 01–03 y la validación estática. |
| El PIN del trabajador no encaja en Supabase Auth | Documentado; requiere decisión. |
| La app sigue usando SQLite | Intencional; la integración es otra etapa. |
| No hay prueba de concurrencia real | El diseño usa bloqueos y restricciones, pero falta prueba de carga. |
| No hay prueba de rendimiento | Fuera de alcance. |
| No hay respaldo automático | Se documenta el respaldo manual antes de migrar. |
| Los datos demo podrían llegar a producción | `seed.sql` vacío, seed desactivado y scripts separados. |
| La llave `service_role` es poderosa | Solo se usa en scripts administrativos, nunca en la app. |

---

## 9. Decisiones que se solicitan al profesor

1. **¿Aprueba el modelo de 11 tablas?**
2. **¿Aprueba separar los costos en `costos_piezas` y `costos_maquinas`?**
3. **¿Aprueba usar `auth.users` + `perfiles` en lugar de una tabla `usuarios` con contraseña?**
4. **¿Qué hacemos con el PIN de 4 a 6 dígitos de los trabajadores?**
   - Opción A: correo y contraseña para todos.
   - Opción B: PIN validado por una función del servidor.
   - Opción C: el PIN queda como acceso local, no como autenticación de producción.
5. **¿Autoriza ejecutar las migraciones en un proyecto de pruebas?**
6. **¿Desea que la app se conecte a Supabase en esta misma entrega o en una siguiente?**

---

## 10. Lista de verificación para la aprobación

- [ ] El análisis coincide con la funcionalidad real de la app.
- [ ] El modelo entidad-relación es comprensible.
- [ ] El diccionario de datos está completo.
- [ ] Las reglas de integridad son aceptables.
- [ ] La matriz de permisos refleja los roles del proyecto.
- [ ] El plan de pruebas es suficiente.
- [ ] La guía de despliegue es segura.
- [ ] Se autoriza ejecutar las migraciones en un entorno de pruebas.
- [ ] Se autoriza (o no) integrar Supabase en la app.

**Firma / observaciones del profesor:**

```
_________________________________________________

_________________________________________________

Fecha: ____ / ____ / ________
```

---

## 11. Siguiente paso inmediato

Si el profesor aprueba:

1. Crear un proyecto de Supabase **de pruebas**.
2. Ejecutar `npx supabase link --project-ref ...`.
3. Ejecutar `npx supabase db push`.
4. Ejecutar las pruebas `01`, `02` y `03`.
5. Documentar los resultados con capturas sin secretos.

Si el profesor pide cambios:

1. Ajustar la migración correspondiente.
2. Volver a ejecutar `node scripts/database/validar_estatico.mjs`.
3. Repetir la revisión.

---

## 12. Estado final

**BASE DE DATOS DISEÑADA Y ENTORNO PREPARADO. PENDIENTE DE APROBACIÓN DEL PROFESOR.**
