# Inventario de análisis estático

## Identidad y configuración de APK

- Ruta examinada: `C:\Users\ellio\Downloads\mi-primera-app-release.apk`
- Tamaño: 77,185,745 bytes
- SHA-256: `F13157F0176481AB2767E3A3D9FEBCC516ED30CE66656D1EE872D1E976F18D5A`
- Package: `com.anonymous.miprimeraapp`; nombre `mi-primera-app`; versión `1.0.0` (versionCode `1`)
- SDK: min 24, target 36, compile 37
- ABI nativos declarados: `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`
- Actividad launcher: `com.anonymous.miprimeraapp.MainActivity`
- Framework observado: Expo / React Native con Hermes

## Componentes y permisos

Componentes declarados en el manifiesto decodificado:

- Activity exportada: `com.anonymous.miprimeraapp.MainActivity`
- Providers no exportados: `expo.modules.filesystem.FileSystemFileProvider` y `androidx.startup.InitializationProvider`
- Receiver: `androidx.profileinstaller.ProfileInstallReceiver` (exportado con permiso `android.permission.DUMP`)

Permisos declarados: `INTERNET`, `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE` (estos dos últimos limitados a `maxSdkVersion=32`), `SYSTEM_ALERT_WINDOW`, `VIBRATE` y el permiso propio `com.anonymous.miprimeraapp.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`.

## Archivos recuperados

`apk-extracted/assets/` conserva directamente `app.config`, `index.android.bundle`, `dexopt/baseline.prof` y `dexopt/baseline.profm`. Sus hashes y tamaños están en `SHA256SUMS.txt`. El bundle release tiene 1,748,772 bytes y SHA-256 `47DEE15DACFD51C68FFD974B927D2512C8BDBB3E1BBCB71731B6291AC3B9D6C7`.

`apktool-decoded/` conserva el manifiesto legible, `apktool.yml`, `classes.dex` y los 1,150 recursos decodificados. Apktool 3.0.3 devolvió código de salida 0. El JAR usado se verificó contra el digest de la release oficial: `dbf930b076c6b9be08d57c449cacefc3bdd6b71ebd59b3066fc0e1f5b14f9423`.

JADX 1.5.7 identificó `MainActivity`, `MainApplication` y `R` en `com.anonymous.miprimeraapp`. La ejecución finalizó con código 3 y registró 29 errores; las salidas incluidas son pseudocódigo decompilado y no deben tratarse como fuentes Kotlin/Java originales ni necesariamente compilables.

El Hermes compiler disponible leyó el bundle como HBC versión 99 y reportó 8,222 funciones y 9,974 entradas de texto. La salida `-dump-bytecode` es desensamblado, no JavaScript legible. Entre las cadenas observadas figuran “BOLTSTOCK INDUSTRIAL”, “Pedidos y Despacho”, “Control de merma semanal”, “Cambiar mi PIN” y claves locales como `@boltstock_login_limits_v1`, `@boltstock_usuarios_v1`, `@boltstock_produccion_v1`, `@boltstock_maquinas_por_equipo_v2`, `@boltstock_mermas_por_equipo_v2` y `@boltstock_pedidos_por_equipo_v2`. Esas cadenas indican estructuras/funciones posibles, no bastan para reconstruir su comportamiento completo.

## Procedencia del scaffold y certeza

El código Expo activo se copió de `CODIGO COPIA SEGURIDAD/proyecto-expo-actualizado`. El `app.config` embebido en la APK y `app.json` coinciden en nombre, slug, versión, orientación y package Android. Sin embargo:

- SHA-256 del bundle release: `47DEE15DACFD51C68FFD974B927D2512C8BDBB3E1BBCB71731B6291AC3B9D6C7`
- SHA-256 del bundle preexistente en el proyecto de respaldo: `34E0151BD88DD79CB1B20805FC07062841D70FE86D3C6628CCF944745B14D1EA`

Los bundles no son iguales y el bundle release no incluye source map. El respaldo es una base de proyecto con metadatos coincidentes, pero no hay evidencia suficiente para afirmar que representa todo el JavaScript de la release. Se preserva el HBC original para recuperación posterior.

REA local (`rea-agents` 6.10.1) no pudo ejecutarse porque este checkout carece de los artefactos nativos Windows `native/windows/build/manifest.json` y `rea-windows-x64.node`; además faltan `x86_64-w64-mingw32-g++` y `x86_64-w64-mingw32-dlltool`, que la guía del checkout requiere para compilarlos. La APK no se procesó mediante REA; las herramientas alternativas descritas arriba operaron localmente.

Metro exportó la app actualizada para Android con el nuevo flujo de pantallas. El build Gradle (`assembleDebug --offline`) falló durante la configuración porque el árbol parcial `node_modules/react-native/gradle/libs.versions.toml` no estaba presente. La instalación local `npm ci` se detuvo primero tras 356 segundos sin salida y el reintento offline tras 120 segundos; por ello Gradle no llegó a validar el código nativo completo. El resultado no demuestra un fallo de la aplicación con dependencias instaladas íntegramente; reintenta `npm ci` y `npm run android` con acceso a npm. El build de release no está firmado con claves privadas del proyecto.
