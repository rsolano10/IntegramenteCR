import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { esNativa } from "../lib/plataforma";
import { avisoVigente, enlaceApp, muestraAvisoEn, sistemaMovil, URL_APP_STORE } from "../lib/abrirEnApp";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";

const CLAVE_CERRADO = "aviso-app-cerrado";
const CLAVE_SESION = "aviso-app-visto";

function leerCerrado(): number | null {
  try {
    const v = Number(localStorage.getItem(CLAVE_CERRADO));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

// En la web desde un celular (iPhone o Android): «Hay una app». Una vez por
// visita; si eligen seguir en la web, no vuelve por una semana. En la app
// instalada no existe.
export function AvisoApp() {
  const { pathname } = useLocation();
  const sistema = typeof navigator === "undefined" ? null : sistemaMovil(navigator.userAgent, navigator.maxTouchPoints);
  const [abierto, setAbierto] = useState(false);
  const [sinApp, setSinApp] = useState(false);

  useEffect(() => {
    if (esNativa || !sistema || !muestraAvisoEn(pathname)) return;
    try {
      if (sessionStorage.getItem(CLAVE_SESION)) return;
    } catch {
      // sin almacenamiento: se muestra igual
    }
    if (!avisoVigente(leerCerrado(), Date.now())) return;
    const t = window.setTimeout(() => {
      setAbierto(true);
      try {
        sessionStorage.setItem(CLAVE_SESION, "1");
      } catch {
        // nada
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [pathname, sistema]);

  if (!abierto || !sistema) return null;

  const seguirEnLaWeb = () => {
    try {
      localStorage.setItem(CLAVE_CERRADO, String(Date.now()));
    } catch {
      // nada
    }
    setAbierto(false);
  };

  const abrir = () => {
    const ruta = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.location.href = enlaceApp(sistema, window.location.host, ruta);
    // iPhone sin la app: el esquema no abre nada y la página sigue a la vista.
    if (sistema === "ios") {
      window.setTimeout(() => {
        if (document.visibilityState === "visible") setSinApp(true);
      }, 1800);
    }
  };

  const tienda = sistema === "android" ? "Google Play" : URL_APP_STORE ? "la App Store" : null;

  return (
    <Modal onClose={seguirEnLaWeb}>
      <div className="grid gap-4 pt-1">
        <img src="/marca/isotipo.png" alt="" className="w-12 h-auto" />
        <h2 id="aviso-app-titulo" className="m-0 font-serif font-normal text-[26px] leading-tight text-tinta">
          IntegraMente en Casa también es una app
        </h2>
        <p className="m-0 text-base leading-relaxed text-tinta-suave">
          En la app, los recordatorios llegan al teléfono y los enlaces de los correos y de WhatsApp se abren directo ahí.
        </p>
        {sinApp ? (
          <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-base leading-relaxed text-aviso-texto" role="status">
            Parece que la app todavía no está en este teléfono.
            {URL_APP_STORE ? " Podés instalarla desde la App Store." : " Pedile el enlace para instalarla al equipo por WhatsApp."}
          </p>
        ) : (
          tienda && <p className="m-0 text-base leading-relaxed text-tinta-tenue">Si todavía no la tenés, te llevamos a {tienda} para instalarla.</p>
        )}
        <div className="grid gap-2.5 mt-1">
          {sinApp && URL_APP_STORE ? (
            <Button variant="principal" fullWidth onClick={() => (window.location.href = URL_APP_STORE!)}>
              Instalar desde la App Store
            </Button>
          ) : (
            <Button variant="principal" fullWidth onClick={abrir}>
              Abrir en la app
            </Button>
          )}
          <Button variant="secondary" fullWidth onClick={seguirEnLaWeb}>
            Seguir en la web
          </Button>
        </div>
      </div>
    </Modal>
  );
}
