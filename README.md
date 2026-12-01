# Proyecto recuperado de mi-primera-app

Este directorio contiene un scaffold Expo/React Native independiente y los artefactos estáticos recuperados de la APK release. No reemplaza el proyecto de respaldo original.

## Persistencia y variante AsyncStorage

La app original de este directorio utiliza SQLite mediante `expo-sqlite` (`boltstock-recovered-apk-v1.db`). En el primer inicio migra de forma transaccional los datos operativos del AsyncStorage anterior, verifica los valores y las relaciones, y solo entonces limpia las claves antiguas. Si la importación falla, se revierte y se muestra un error que bloquea el acceso hasta reintentar. Las cuentas antiguas se restablecen según el flujo previo; las nuevas credenciales se almacenan como hashes salados en SQLite y usan una clave pepper protegida por Expo SecureStore, no como texto plano.

Para conservar la versión anterior basada en AsyncStorage, utiliza la copia independiente `..\recovered-apk-asyncstorage-backup`. Esa carpeta no se modifica con la integración SQLite.

Pruebas de persistencia: ejecuta `npm test`, `python src\database\verify_database.py` y `npx expo export --platform android`. La primera valida reglas/mapeo, la segunda valida esquema, importación idempotente, reapertura y rollback con SQLite; la exportación comprueba que Metro empaquete la app para Android.

## Abrir y compilar

1. Instala Node.js y npm y, desde esta carpeta, ejecuta `npm ci`.
2. Para desarrollo, ejecuta `npm start`; en otra terminal, `npm run android`.
3. Para Android Studio, configura un JDK 17 o posterior y un Android SDK compatible con la configuración Gradle del proyecto. Abre `android/` y sincroniza Gradle. Se omitió `android/local.properties` porque contiene una ruta de SDK específica de otra máquina.

Las versiones directas están en `package.json` y `package-lock.json`: Expo 58, React 19.3 y React Native 0.88. El APK examinado declara paquete `com.anonymous.miprimeraapp`, versión `1.0.0`, min SDK 24, target SDK 36 y compile SDK 37.

## Qué contiene

- `src/screens/RecoveredScreensScreen.js`: interfaz integrada de inicio, inventario, mantenimiento y pedidos, conectada al contexto recuperado. Es la entrada principal después del acceso por rol; `src/screens/TeamManagementScreen.js` administra las cuentas del personal y `src/screens/ProductionAnalyticsScreen.js` concentra los reportes financieros.
- `App.js`, `src/`, `assets/` y los manifiestos Gradle: copia del código Expo encontrado en `CODIGO COPIA SEGURIDAD/proyecto-expo-actualizado`; el código no se obtuvo por decompilación del bundle.
- `android/`: scaffold nativo generado que conserva Gradle Wrapper, manifiestos y fuentes Kotlin. Se excluyeron cachés, salidas de compilación, `local.properties` y el bundle generado anterior.
- `evidence/apk-extracted/assets/`: los cuatro archivos bajo `assets/` extraídos directamente del APK, incluido el bundle Hermes original.
- `evidence/apktool-decoded/`: manifiesto XML decodificado, `apktool.yml`, DEX original y los recursos decodificados (1,150 archivos bajo `res/`).
- `evidence/jadx/`: fuentes Java decompiladas de la actividad y aplicación Android. Son salidas de JADX, no fuentes originales.
- `evidence/source-archive/`: conserva `App.original_gpt_luna.js`, que estaba en la copia de respaldo pero no es el punto de entrada activo.
- `evidence/recovery-manifest.json` y `evidence/SHA256SUMS.txt`: inventario y hashes SHA-256 de los artefactos de evidencia.

El código de respaldo describe acceso por PIN/supervisor, inicio, inventario de maquinaria y stock, mermas/piezas perdidas, pedidos y empresa. El bundle de la APK contiene textos y claves de almacenamiento que corroboran partes de ese dominio y también señala estado adicional; véase el informe de evidencia antes de asumir que el scaffold reproduce la release.

La pantalla nueva reutiliza `AppContext`, el formulario existente de pedidos y los datos del código fuente disponible. Las capturas en `Pantallas Boltstock/Actividad 4` se tomaron como guía de maquetación; los contadores fijos de esas maquetas no se presentan como telemetría de la APK. Los datos se muestran desde el estado local recuperado. La similitud es visual y funcional aproximada, no una comparación píxel a píxel contra la APK ejecutándose.

## Accesos por rol y costos

- **Trabajador:** entra con usuario único y PIN individual de 4–6 dígitos, asignados por el dueño o un gerente; comparte las pantallas de operación, consulta el inventario y puede registrar mantenimientos. No ve costos, tasas ni análisis monetario.
- **Gerente:** entra con usuario y contraseña de al menos 8 caracteres creados por el dueño; usa las pantallas operativas, puede crear/eliminar cuentas de trabajadores y consultar/configurar costos de producción y refacciones. No puede crear gerentes ni administrar la cuenta del dueño.
- **Dueño:** entra con usuario y contraseña y puede crear/eliminar cuentas de trabajadores y gerentes, además de gestionar los costos y reportes.
- **Primer inicio:** antes de permitir accesos de trabajadores o gerentes, la app solicita crear la primera cuenta del dueño con nombre, usuario y contraseña propia (mínimo 8 caracteres). No hay usuario, contraseña ni PIN predeterminados en el código. Las cuentas guardadas por versiones anteriores se eliminan mediante la migración descrita abajo.
- **Migración inicial de accesos:** en la primera apertura de esta versión se eliminan una sola vez, mediante un marcador de versión, las credenciales de dueño y todas las cuentas del equipo para obligar a crear accesos nuevos. Después, el dueño crea de nuevo las cuentas de gerente y trabajador. No se eliminan inventario, pedidos, planta seleccionada, mantenimientos ni costos.
- **Restablecer accesos:** desde Seguridad, el dueño puede confirmar el borrado de la cuenta dueña y todas las cuentas de gerente/trabajador. La sesión se cierra y vuelve a aparecer el alta del dueño; inventario, pedidos, mantenimientos, costos y preferencias permanecen guardados.
- **Equipo local:** la app guarda solo hashes salados de las credenciales en SQLite y protege el pepper con Expo SecureStore. Es un prototipo local-first: no existe servidor de autenticación, sincronización entre dispositivos, recuperación de cuenta ni control de intentos centralizado. No uses contraseñas reales ni despliegues esto como autenticación de producción.
- **Inventario y merma:** Inventario separa las vistas de maquinaria/stock y registro de merma; el indicador de merma en Inicio abre directamente esa vista. Ahí se guardan y filtran tres categorías: piezas rotas/dañadas, fuera de medida/tolerancia e incompletas/faltantes. Cada registro conserva pieza, SKU, cantidad, motivo, fecha y usuario en SQLite; documentar merma no cambia existencias automáticamente. Los retiros de refacciones se registran aparte como mantenimiento, que descuenta del stock las piezas reemplazadas y conserva máquina, motivo y horas detenidas.
- **Costos de producción:** dueño/gerente configura costo por hora detenida de cada máquina y costo unitario de cada refacción. El reporte calcula costo de producción detenida y refacciones con esas tarifas; no se asigna moneda ni se inventan precios. Los importes se expresan como unidades monetarias locales y las tarifas faltantes se señalan como no configuradas. El total combina solo rubros calculables y puede ser parcial mientras falten tasas.
- **Proveedores y pedidos:** las piezas se clasifican explícitamente como pequeñas, medianas o grandes al crear su primer pedido; la clasificación queda guardada en el catálogo y asigna uno de tres proveedores por tamaño. Los filtros son En proceso, Cancelados y Confirmados; se puede cancelar un pedido en proceso y confirmar la recepción para ingresar stock. Estados anteriores se normalizan al abrir el proyecto.

Las cuentas y PIN de empleados pueden borrarse desde “Restablecer accesos”; “Restablecer Inventario de Fábrica” borra además el inventario y los demás datos locales. Tasas y registros persisten solo en este dispositivo. El estado no autenticado no recibe datos operativos; las operaciones y reportes también verifican rol/sesión. Aun así, el acceso local no sustituye un backend: los datos guardados pueden ser inspeccionados o modificados en el dispositivo.

Las reglas de negocio principales tienen pruebas en `src/domain/businessRules.test.js`; ejecuta `npm test`. `npm run lint` revisa `src/` con la configuración plana de ESLint para Expo. TypeScript no está configurado en este scaffold.

## Copia privada en GitHub

La carpeta `evidence/` contiene localmente los bytes recuperados. `.gitignore` excluye de la copia remota el bundle Hermes, DEX, recursos decodificados, hashes/inventario detallado y otras salidas crudas; solo se publica `evidence/APK_ANALYSIS.md`. También se excluyen `node_modules`, salidas Gradle, configuración local de SDK y almacenes de claves. El build de `debug` utiliza la configuración estándar de Gradle; el de `release` queda sin firmar hasta que configures una clave propia fuera del repositorio.

Por este filtrado, los paths de evidencia binaria mencionados en este README describen el workspace local y no están presentes en el clon remoto; allí queda el resumen `evidence/APK_ANALYSIS.md`.

## Evidencia y límites

La entrada original fue `C:\Users\ellio\Downloads\mi-primera-app-release.apk` (77,185,745 bytes; SHA-256 `F13157F0176481AB2767E3A3D9FEBCC516ED30CE66656D1EE872D1E976F18D5A`). No se ejecutó ni se modificó, y no se envió a servicios externos.

El bundle es bytecode Hermes (versión HBC 99). El Hermes compiler local pudo inspeccionar y volcar bytecode, pero no recuperar JavaScript fuente; no se encontró source map dentro del APK. Además, el bundle incluido en el scaffold de respaldo no coincide por hash con el bundle release. Por ello, el código del scaffold es una base recuperada del respaldo existente, no una reconstrucción comprobada del estado exacto de la APK ni una equivalencia funcional garantizada. El bundle release intacto está incluido para análisis posterior.

JADX 1.5.7 produjo fuentes para el wrapper Android, pero terminó con 29 errores de decompilación; la lógica de negocio principal reside en el bundle React Native, no en esas clases Java. Apktool 3.0.3 decodificó recursos y manifiesto correctamente.

Metro exportó la app para Android correctamente desde la pantalla nueva. El ensamblado Gradle no se completó: `assembleDebug --offline` falló al buscar `node_modules/react-native/gradle/libs.versions.toml`. La instalación local `npm ci` se detuvo antes de completar la extracción de paquetes, primero tras 356 segundos sin salida y luego, al reintentar offline, tras 120 segundos; por ello ese archivo falta en el `node_modules` parcial. El intento de build no permite concluir que el proyecto falle con una instalación íntegra. Repite `npm ci` en una red con acceso a npm y luego `npm run android` (o abre `android/` con un SDK/JDK compatibles).

Se intentó el CLI del REA local, pero no pudo arrancar: el checkout no contiene `native/windows/build/manifest.json` ni `rea-windows-x64.node`, y no están instalados los compiladores MinGW-w64 que sus instrucciones requieren para generar esos artefactos en Windows. No se usó un binario precompilado de una revisión no verificada. El análisis estático alternativo se hizo localmente con Android SDK `aapt`, Apktool, JADX y el Hermes compiler disponible.

El proyecto usa persistencia local y datos de ejemplo. Revisa `src/context/AppContext.js` y `src/data/initialData.js` antes de distribuirlo. No se recuperan claves de firma, estado local de usuarios/dispositivo ni servicios externos que no estén en los artefactos.
