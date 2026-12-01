import type { CapacitorConfig } from "@capacitor/cli";

// App instalable (iOS y Android) con Capacitor: envuelve el mismo build de la
// web (dist/). La web sigue igual: `npm run dev` y el deploy de Vercel no
// usan nada de esto. Para la app: `npm run app:sync` y abrir el proyecto
// nativo con `npm run app:ios` o `npm run app:android`.
const config: CapacitorConfig = {
  appId: "com.integramentecr.app",
  appName: "IntegraMente",
  webDir: "dist",
  backgroundColor: "#f7f4e9",
  ios: {
    // La app ocupa toda la pantalla; el espacio de la muesca y de la barra
    // de inicio lo pone el CSS solo dentro de la app (html.app-ios, ver
    // src/index.css). Con "always" la página quedaba con scroll de más.
    contentInset: "never",
    backgroundColor: "#ffffff",
  },
  android: {
    backgroundColor: "#f7f4e9",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#f7f4e9",
      showSpinner: false,
    },
    StatusBar: {
      // Android: la app empieza debajo de la barra de estado, que toma el
      // blanco del encabezado con letras oscuras.
      overlaysWebView: false,
      style: "LIGHT",
      backgroundColor: "#ffffff",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
