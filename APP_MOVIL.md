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
- Los enlaces que se mandan (resumen para el médico, correos de contraseña, referidos) apuntan al sitio público (`VITE_SITE_URL`, por defecto test.integramentecr.com).
- La lectura en voz usa la voz del teléfono cuando no hay ElevenLabs.
- No hay imprimir ni descargar: se comparte con el menú del teléfono.
- Android: el botón atrás vuelve; en el inicio, cierra la app.
- Pagos: la app no cobra; todo sigue por WhatsApp.

## Avisos push

Mismos momentos que WhatsApp (8:00 a.m., 2:45 p.m., 7:00 p.m. y semana nueva), con su propio registro (`push_log`) y su interruptor en Administración → Servicios. Función: `supabase/functions/push-notify-tick` (pg_cron cada 10 minutos). Sin las claves no envía nada.

Para activarlos:

1. **Build**: compilar con `VITE_PUSH_NATIVO=1` (en `.env.local` o en la línea del comando). Sin eso la app no pide permiso.
2. **Android**: copiar `google-services.json` (Firebase) en `android/app/`.
3. **iOS**: en Xcode, *Signing & Capabilities* → agregar *Push Notifications*.
4. **Secretos en Supabase** (los pone el dueño de la cuenta, nunca en el código):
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

### Google Play Console (USD 25, una vez)
1. play.google.com/console → crear la cuenta (organización evita la prueba obligatoria de 12 personas por 14 días).
2. Crear la app → *Pruebas internas* → subir el `.aab` firmado.
3. La clave de firma (keystore) se guarda fuera del repositorio; si se pierde, no se pueden publicar actualizaciones.

## Pendiente antes de las tiendas

- Enlaces universales (que los correos abran la app en lugar del navegador): necesitan el Team ID de Apple y la huella de la clave de Android.
- Ícono en alta resolución: hoy sale del de 512 px ampliado (`recursos-app/`).
