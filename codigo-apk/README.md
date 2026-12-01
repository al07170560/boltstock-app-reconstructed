# Código propio de la APK

Esta carpeta consolida el **código propio de la app** que estaba en el repositorio
[`Codigo---apk`](https://github.com/al07170560/Codigo---apk) (commit `ead5f04`),
para tener el proyecto de desarrollo y el código de la APK en un solo lugar.

## Qué incluye

| Ruta | Contenido |
| --- | --- |
| `sources/com/anonymous/miprimeraapp/` | Clases Java propias de la app. |
| `resources/AndroidManifest.xml` | Manifest de la APK (permisos, actividades, configuración). |
| `resources/assets/app.config` | Configuración de Expo empaquetada. |
| `resources/assets/app.fingerprint` | Huella de la configuración de Expo. |

`R.java` es generado automáticamente por el compilador de Android a partir de los
recursos; se conserva porque pertenece al paquete de la app.

## Qué NO incluye

El repositorio `Codigo---apk` también contiene código descompilado de dependencias y
librerías. Se excluyó a propósito para no inflar este repositorio (~215 MB en total):

- `sources/androidx/`, `sources/kotlin/`, `sources/kotlinx/`, `sources/facebook/`,
  `sources/expo/`, `sources/io/`, `sources/okhttp3/`, `sources/org/`, etc.
- `resources/lib/` (librerías nativas `.so`, ~152 MB).
- `resources/res/` (recursos empaquetados de la app y de las librerías).

Si se necesita el volcado completo, sigue disponible en el repositorio de origen.

## Relación con el proyecto actual

El código de la aplicación que se edita y mantiene está en la raíz de este
repositorio (`App.js`, `src/`, `supabase/`, `docs/database/`, etc.). Esta carpeta es
material de referencia de la APK original, no se compila ni se ejecuta aquí.
