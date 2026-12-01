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
    // El contenido respeta la muesca y la barra de inicio del iPhone sin
    // tocar el CSS de la web.
    contentInset: "always",
    backgroundColor: "#f7f4e9",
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
