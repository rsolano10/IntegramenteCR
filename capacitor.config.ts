import type { CapacitorConfig } from "@capacitor/cli";

// App instalable (iOS y Android) con Capacitor: envuelve el mismo build de la
// web (dist/). La web sigue igual: `npm run dev` y el deploy de Vercel no
// usan nada de esto. Para la app: `npm run app:sync` y abrir el proyecto
// nativo con `npm run app:ios` o `npm run app:android`.
const config: CapacitorConfig = {
  // Identificador de iPhone. En Android, Google Play reservó otro:
  // integramente.en.casa (applicationId en android/app/build.gradle).
  appId: "com.integramentecr.app",
  appName: "IntegraMente",
  webDir: "dist",
  backgroundColor: "#f7f4e9",
  ios: {
    // La app ocupa toda la pantalla; el espacio de la muesca y de la barra
    // de inicio lo pone el CSS solo dentro de la app (html.app-ios, ver
    // src/index.css). Con "always" la página quedaba con scroll de más.
    contentInset: "never",
    // En el iPad, el tamaño de texto del sistema solo se aplica en modo móvil.
    preferredContentMode: "mobile",
    backgroundColor: "#ffffff",
  },
  android: {
    backgroundColor: "#f7f4e9",
  },
  plugins: {
    SplashScreen: {
      // La oculta la app cuando la primera pantalla ya está dibujada
      // (src/lib/nativo.ts): sin destello en blanco.
      launchAutoHide: false,
      backgroundColor: "#f7f4e9",
      showSpinner: false,
    },
    StatusBar: {
      // iPhone: la app ocupa toda la pantalla, también detrás de la isla
      // dinámica (con false iOS achica la app y deja un hueco en blanco
      // arriba); el lugar de la hora y la batería lo pone el CSS
      // (html.app-ios). En Android se pide lo contrario al arrancar
      // (src/lib/nativo.ts): la app empieza debajo de la barra de estado.
      overlaysWebView: true,
      style: "LIGHT",
      backgroundColor: "#ffffff",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    // Entrar con Google y Apple (src/lib/ingresoSocial.ts). Sin Facebook ni
    // Twitter: sus SDK no se incluyen en la app.
    SocialLogin: {
      providers: { google: true, apple: true, facebook: false, twitter: false },
      logLevel: 1,
    },
  },
};

export default config;
