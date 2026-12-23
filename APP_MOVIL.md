# App instalable (iOS y Android)

La app es el mismo código que la web, envuelto con Capacitor 8. **La web no cambia**: `npm run dev`, `npm run build` y el deploy de Vercel funcionan igual. Lo nativo solo se activa dentro de la app (`src/lib/plataforma.ts`, `src/lib/nativo.ts`).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run app:sync` | Compila la web y la copia a los proyectos `ios/` y `android/`. Correrlo después de cada cambio. |
| `npm run app:android` | Abre el proyecto en Android Studio (opcional). |
| `npm run app:ios` | Abre el proyecto en Xcode. |
| `npm run app:iconos` | Regenera íconos y pantalla de inicio desde `recursos-app/`. |

APK de prueba sin Android Studio:

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@21 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
npm run app:sync && (cd android && ./gradlew assembleDebug)
# android/app/build/outputs/apk/debug/app-debug.apk
```

## Qué es distinto dentro de la app

- Abre en el ingreso (no hay portada pública) y al cerrar sesión vuelve ahí.
- Los enlaces que se mandan (resumen para el médico, correos de contraseña, referidos) apuntan al sitio público (`VITE_SITE_URL`, por defecto encasa.integramentecr.com).
- La lectura en voz usa la voz del teléfono cuando no hay ElevenLabs.
- No hay imprimir ni descargar: se comparte con el menú del teléfono.
- Android: el botón atrás vuelve; en el inicio, cierra la app.
- Pagos: la app no cobra; todo sigue por WhatsApp.

## Avisos de la app (rediseño 2026-12-02)

Cada canal hace lo que mejor hace, y **un solo canal por persona y por momento**:

- **El teléfono (local)** programa todo lo que tiene hora (`src/lib/avisosLocales.ts`; el cálculo, con tests, en `src/lib/avisosPlan.ts`), 7 días hacia adelante:
  - 7:30 a.m., resumen del día (solo con 2 o más actividades, o alguna sin hora);
  - a la hora de cada actividad (o 15 min antes), con [Empezar] y [En 30 min]; las que caen a menos de 30 min van en un solo aviso;
  - 7:00 p.m., cierre: lo que quedó sin anotar (una línea amable) y qué dejar a mano para mañana.
  - Nada entre 9 p.m. y 7 a.m. Agrupados por persona.
  - El participante: solo a la hora de cada actividad (texto simple, solo [Empezar]) y qué preparar; nunca «quedó sin anotar». La familia lo puede apagar en Mi cuenta → Avisos (`patients.avisos_participante`, por defecto encendido).
- **Push** solo para lo que cambia: semana nueva (`push-notify-tick` el día que empieza, o `admin-accounts` al publicar), cambios de la clínica en una semana en curso (`avisos-sync`, «Cambió la semana») y, en silencio, la actividad que otra persona registró o que la clínica quitó: el iPhone cancela ese aviso aunque la app esté cerrada (`AppDelegate.swift`, con los mismos ids que `avisosPlan.ts` y `_shared/avisosIds.ts`; hay un test que los compara). En Android el silencioso solo actúa con la app abierta.
- **WhatsApp** es el respaldo: no le escribe a quien tiene un teléfono con avisos activos visto en los últimos 3 días (`_shared/avisosApp.ts`, por `push_tokens.actualizado_en`, que se renueva cada vez que la app reprograma).
- Preferencias de cada cuenta (`preferencias_avisos`): resumen, actividad, cierre, anticipación y canal («En la app» / «Por WhatsApp»).
- Administración → Gastos → Servicios: el interruptor general de la app y uno por tipo (resumen, actividad, cierre, semana y cambios).
- Toques y botones quedan en `avisos_eventos` (tipo y acción, sin contenido) para medir si sirven.

## Avisos push

Solo lo que cambia (ver la sección anterior), con su propio registro (`push_log`). Funciones: `push-notify-tick` (pg_cron cada 10 minutos, semana nueva), `avisos-sync` (registros y cambios de la clínica) y `admin-accounts` (al publicar). Sin las claves no envía nada.

Para activarlos:

1. **iPhone: listo.** La capacidad de avisos está en `ios/App/App/App.entitlements` y las claves de Apple en Supabase (2026-12-01). `VITE_PUSH_NATIVO=0` lo apaga.
2. **Android: listo.** `android/app/google-services.json` (proyecto Firebase integramente-en-casa-a6745, con las apps `com.integramentecr.app` e `integramente.en.casa`) y el secreto `FCM_SERVICE_ACCOUNT` en Supabase (2026-12-01). Sin ese archivo la app se cerraría al registrarse: no borrarlo.
3. El permiso nunca se pide al abrir la app: es el mismo de los avisos del teléfono (hoja de semana nueva o Mi cuenta → Avisos). Con el permiso dado, el teléfono se registra siempre; el servidor decide qué manda según los interruptores de Administración y las preferencias de la cuenta.
4. El servidor prueba primero el entorno de `APNS_PRODUCTION` y, si Apple no reconoce el teléfono, el otro: sirven igual la app instalada desde Xcode y la de TestFlight.
5. **Secretos en Supabase** (los pone el dueño de la cuenta, nunca en el código):
   - `FCM_SERVICE_ACCOUNT`: el JSON completo de la cuenta de servicio de Firebase.
   - `APNS_KEY_P8`, `APNS_KEY_ID`, `APNS_TEAM_ID`: la clave de Apple (.p8) y sus identificadores.
   - `APNS_PRODUCTION=1` para TestFlight y la tienda (sin eso, el entorno de desarrollo de Xcode).

```sh
supabase secrets set FCM_SERVICE_ACCOUNT="$(cat cuenta-servicio.json)"
supabase secrets set APNS_KEY_P8="$(cat AuthKey_XXXX.p8)" APNS_KEY_ID=XXXX APNS_TEAM_ID=YYYY APNS_PRODUCTION=1
```

## Cuentas (las crea el dueño del proyecto)

### Firebase (gratis, para Android)
1. console.firebase.google.com → *Agregar proyecto* → «IntegraMente» (Analytics: no hace falta).
2. *Agregar app* → Android → paquete `com.integramentecr.app` → descargar `google-services.json`.
3. *Configuración del proyecto* → *Cuentas de servicio* → *Generar nueva clave privada* (JSON) → secreto `FCM_SERVICE_ACCOUNT`.

### Apple Developer (USD 99 al año, para iPhone y TestFlight)
1. developer.apple.com/programs → *Enroll*. Como persona es más rápido; como organización pide número D-U-N-S y el nombre legal (es el que aparece en la tienda).
2. *Certificates, IDs & Profiles* → *Identifiers* → App ID `com.integramentecr.app` con *Push Notifications*.
3. *Keys* → nueva clave con *Apple Push Notifications service (APNs)* → descargar el `.p8` (se baja una sola vez) y anotar *Key ID* y *Team ID*.
4. appstoreconnect.apple.com → *Mis apps* → nueva app con ese bundle ID → TestFlight para probar.

### Ingreso con Apple (web y iPhone)
- iPhone: App ID `com.integramentecr.app` con *Sign in with Apple*. Web: Services ID `com.integramentecr.app.web`, con dominios `vamjqcmklwrkjcgzwsnm.supabase.co` y `encasa.integramentecr.com` y regreso a `https://vamjqcmklwrkjcgzwsnm.supabase.co/auth/v1/callback`.
- Clave *Sign in with Apple*: `docs/auth/AuthKey_XNQB84XR42.p8` (fuera del repositorio; respaldala). En Supabase: Client IDs `com.integramentecr.app.web,com.integramentecr.app`.
- **La firma de la web vence cada 6 meses** (la próxima: 2027-06-21). Si vence, «Continuar con Apple» deja de andar en la web (el iPhone sigue). Renovar: `SUPABASE_ACCESS_TOKEN=… node scripts/apple-secreto.mjs docs/auth/AuthKey_XNQB84XR42.p8`.
- Al borrar o cerrar una cuenta que entró con Apple se le avisa a Apple (lo pide la App Store): la función `apple-token` guarda el token al entrar (tabla `apple_tokens`, sin acceso desde la app) y `derechos-datos` / `admin-accounts` lo revocan. Secretos de las funciones: `APPLE_P8`, `APPLE_KEY_ID`, `APPLE_TEAM_ID`.

### Paquete para Google Play (.aab)

Identificador en Android: **`integramente.en.casa`** (el que reservó Google Play; `applicationId` en `android/app/build.gradle`). En iPhone sigue `com.integramentecr.app`.

La clave de firma (upload key) vive **fuera del repositorio**, en `~/IntegraMente-firma-android/` (`integramente-upload.jks` y `keystore.properties` con la contraseña). Respaldala en un gestor de contraseñas: si se pierde, hay que pedirle a Google que la cambie. Otra ruta: variable `INTEGRAMENTE_KEYSTORE` con el `.properties`.

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@21 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
npm run app:sync && (cd android && ./gradlew bundleRelease)
# android/app/build/outputs/bundle/release/app-release.aab
```

**Publicar en pruebas internas (desde la segunda versión, sin entrar a la consola):**

```sh
python3 -I scripts/play/publicar.py --notas "Qué cambió"   # compila, firma, sube y publica
python3 -I scripts/play/publicar.py --validar              # todo menos publicar
```

El script toma el `versionCode` más alto que tiene Play y usa el siguiente (lo escribe en `build.gradle`). Usa la cuenta de servicio `play-publicador@integramente-en-casa-a6745.iam.gserviceaccount.com` (JSON en `~/IntegraMente-firma-android/`, o la ruta en `PLAY_SERVICE_ACCOUNT`), invitada en Play Console con «Publicar en pruebas» y «Ver información de la app». El proyecto de Google Cloud es de una cuenta de Google y Play Console de otra: funciona igual.

Enlaces que abren la app en Android: `public/.well-known/assetlinks.json` con dos huellas SHA-256: la de la clave de firma de Google Play (`DA:EB:…:DB:F0`, la que llevan las instalaciones desde Play) y la de la upload key (`E0:11:…:D0:CC`, la de los APK de prueba).

### Google Play Console (USD 25, una vez)
1. play.google.com/console → crear la cuenta (organización evita la prueba obligatoria de 12 personas por 14 días).
2. Crear la app → *Pruebas internas* → subir el `.aab` firmado.
3. La clave de firma (keystore) se guarda fuera del repositorio; si se pierde, no se pueden publicar actualizaciones.

## Pendiente antes de las tiendas

- Android (listo): los enlaces `encasa.integramentecr.com/app/...` abren la app (y los viejos de `test.`, que redirige al nuevo) (`assetlinks.json` con las dos huellas).
- iPhone (listo): los enlaces `encasa.integramentecr.com/app/...` abren la app (y los viejos de `test.`, que redirige al nuevo) (`public/.well-known/apple-app-site-association`, Team ID 49ZS3YHPTR, y `applinks:` en `App.entitlements`). El resumen para el médico y los enlaces de contraseña siguen en el navegador. Si se cambia de dominio, actualizar los dos archivos.
- Ícono en alta resolución: hoy sale del de 512 px ampliado (`recursos-app/`).
