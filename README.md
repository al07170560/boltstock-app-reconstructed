# BoltStock Industrial — mi-primera-app

App Expo/React Native de control de planta y taller (inventario, mermas, mantenimiento, pedidos, costos de producción y accesos por rol). Este repositorio es ahora el **proyecto activo fusionado**: parte de la estructura y las bases del proyecto original (`AppsMoviles`) y agrega los avances de UI/funcionalidad recuperados de la última APK publicada (roles, persistencia en SQLite, mantenimiento, costos de producción y gestión de equipo).

Para el detalle de qué cambió entre la versión original y esta, y la matriz de casos de prueba, ve a [`BITACORA_Y_CASOS_DE_PRUEBA_BOLTSTOCK.md`](./BITACORA_Y_CASOS_DE_PRUEBA_BOLTSTOCK.md) (sección 5, "Versión 2.0").

## Persistencia

La app usa SQLite mediante `expo-sqlite` (`boltstock-recovered-apk-v1.db`). En el primer inicio migra de forma transaccional los datos operativos que antes vivían en AsyncStorage, verifica los valores y las relaciones, y solo entonces limpia las claves antiguas. Si la importación falla, se revierte y se muestra un error que bloquea el acceso hasta reintentar. Las credenciales se almacenan como hashes salados en SQLite y usan una clave pepper protegida por Expo SecureStore, no como texto plano.

Pruebas de persistencia: ejecuta `npm test` y `python src\database\verify_database.py`. La primera valida reglas de negocio y el mapeo relacional; la segunda valida esquema, importación idempotente, reapertura y rollback con SQLite.

## Abrir y compilar

1. Instala Node.js y npm y, desde esta carpeta, ejecuta `npm install` (o `npm ci`).
2. Para desarrollo, ejecuta `npm start`; en otra terminal, `npm run android`.
3. `android/` e `ios/` **no se versionan**: son generados por Expo (Continuous Native Generation). Si no existen o quieres regenerarlos desde `app.json`, ejecuta `npx expo prebuild --clean`. No los edites a mano; configura el comportamiento nativo en `app.json` y sus plugins.
4. Para Android Studio, configura un JDK 17 o posterior y un Android SDK compatible, abre `android/` (después de generarlo) y sincroniza Gradle.

Las versiones están fijas en `package.json`/`package-lock.json`: Expo ~58.1, React 19.3 y React Native 0.88. `app.json` declara el paquete `com.anonymous.miprimeraapp`.

## Estructura del proyecto

```
src/
  components/   Header, modales y la barra de navegación inferior
  constants/    colores y tema compartido
  context/      AppContext: estado global, roles, acciones de negocio
  data/         datos iniciales / semilla
  database/     esquema SQL, llaves y proyección relacional (+ pruebas)
  domain/       reglas de negocio puras (+ pruebas)
  navigation/   Auth/Main/BottomTab navigators
  screens/      pantallas de la app
  services/     acceso a la base de datos y migración de accesos (+ pruebas)
docs/database/  documentación de diseño de base de datos (roadmap)
supabase/       configuración y migraciones de un futuro backend (roadmap, aún no conectado a la app)
```

Esta organización es la misma que la del proyecto original (`src/components`, `constants`, `context`, `data`, `navigation`, `screens`, `services`), con `database/` y `domain/` agregados por la integración de SQLite y reglas de negocio con pruebas.

## Accesos por rol y costos

- **Trabajador:** entra con usuario único y PIN individual de 4–6 dígitos, asignados por el dueño o un gerente; comparte las pantallas de operación, consulta el inventario y puede registrar mantenimientos. No ve costos, tasas ni análisis monetario.
- **Gerente:** entra con usuario y contraseña de al menos 8 caracteres creados por el dueño; usa las pantallas operativas, puede crear/eliminar cuentas de trabajadores y consultar/configurar costos de producción y refacciones. No puede crear gerentes ni administrar la cuenta del dueño.
- **Dueño:** entra con usuario y contraseña y puede crear/eliminar cuentas de trabajadores y gerentes, además de gestionar los costos y reportes.
- **Primer inicio:** antes de permitir accesos de trabajadores o gerentes, la app solicita crear la primera cuenta del dueño con nombre, usuario y contraseña propia (mínimo 8 caracteres). No hay usuario, contraseña ni PIN predeterminados en el código.
- **Migración inicial de accesos:** en la primera apertura de esta versión se eliminan una sola vez, mediante un marcador de versión, las credenciales de dueño y todas las cuentas del equipo para obligar a crear accesos nuevos. Después, el dueño crea de nuevo las cuentas de gerente y trabajador. No se eliminan inventario, pedidos, planta seleccionada, mantenimientos ni costos.
- **Restablecer accesos:** desde Seguridad, el dueño puede confirmar el borrado de la cuenta dueña y todas las cuentas de gerente/trabajador. La sesión se cierra y vuelve a aparecer el alta del dueño; inventario, pedidos, mantenimientos, costos y preferencias permanecen guardados.
- **Equipo local:** la app guarda solo hashes salados de las credenciales en SQLite y protege el pepper con Expo SecureStore. Es un prototipo local-first: no existe servidor de autenticación, sincronización entre dispositivos, recuperación de cuenta ni control de intentos centralizado. No uses contraseñas reales ni despliegues esto como autenticación de producción.
- **Inventario y merma:** Inventario separa las vistas de maquinaria/stock y registro de merma; el indicador de merma en Inicio abre directamente esa vista. Ahí se guardan y filtran tres categorías: piezas rotas/dañadas, fuera de medida/tolerancia e incompletas/faltantes. Cada registro conserva pieza, SKU, cantidad, motivo, fecha y usuario en SQLite; documentar merma no cambia existencias automáticamente. Los retiros de refacciones se registran aparte como mantenimiento, que descuenta del stock las piezas reemplazadas y conserva máquina, motivo y horas detenidas.
- **Costos de producción:** dueño/gerente configura costo por hora detenida de cada máquina y costo unitario de cada refacción. El reporte calcula costo de producción detenida y refacciones con esas tarifas; no se asigna moneda ni se inventan precios. Los importes se expresan como unidades monetarias locales y las tarifas faltantes se señalan como no configuradas. El total combina solo rubros calculables y puede ser parcial mientras falten tasas.
- **Proveedores y pedidos:** las piezas se clasifican explícitamente como pequeñas, medianas o grandes al crear su primer pedido; la clasificación queda guardada en el catálogo y asigna uno de tres proveedores por tamaño. Los filtros son En proceso, Cancelados y Confirmados; se puede cancelar un pedido en proceso y confirmar la recepción para ingresar stock.

Las cuentas y PIN de empleados pueden borrarse desde "Restablecer accesos"; "Restablecer Inventario de Fábrica" borra además el inventario y los demás datos locales. Tasas y registros persisten solo en este dispositivo. El estado no autenticado no recibe datos operativos; las operaciones y reportes también verifican rol/sesión. Aun así, el acceso local no sustituye un backend: los datos guardados pueden ser inspeccionados o modificados en el dispositivo.

Las reglas de negocio principales tienen pruebas en `src/domain/businessRules.test.js`; ejecuta `npm test`. `npm run lint` revisa `src/` con la configuración plana de ESLint para Expo.

## Roadmap (no implementado aún en la app)

`docs/database/` y `supabase/` documentan un diseño de backend en PostgreSQL/Supabase pensado para una futura sincronización en la nube. **La app todavía no se conecta a Supabase**: toda la persistencia activa es local, en SQLite. Revisa `.env.example` para las variables que ese futuro backend necesitaría.

## Evidencia forense (fuera de este repositorio)

El análisis de la APK (bundle Hermes extraído, salidas de `apktool`/JADX, hashes SHA-256 y el código Java/Kotlin propio de la APK bajo `codigo-apk/`) se archivó localmente fuera de este proyecto, en `C:\Users\ellio\boltstock-evidencia-forense`, para mantener este repositorio enfocado solo en la app. Ese análisis concluyó que el código fuente de este repositorio no se obtuvo decompilando el bundle Hermes (no es posible sin source map) sino que proviene de una copia de respaldo existente (`CODIGO COPIA SEGURIDAD/proyecto-expo-actualizado`); el bundle del release histórico tampoco coincide por hash con el de ese respaldo, así que este código es una base recuperada, no una reconstrucción byte a byte garantizada de ninguna versión publicada específica.
