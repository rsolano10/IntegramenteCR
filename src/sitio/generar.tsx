// Páginas públicas como HTML ya escrito. La app se dibuja con JavaScript, y
// muchos rastreadores (los de ChatGPT, Claude y otros) no lo ejecutan: sin
// esto recibían una página vacía. Lo usa scripts/sitio/generar.mjs después de
// compilar; no entra en el código que descarga el navegador.
import { StrictMode, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { Route, Routes, StaticRouter } from "react-router-dom";
import { SaltarAlContenido } from "../components/ui/SaltarAlContenido";
import { Landing } from "../pages/Landing";
import { Medicos, ReferirPaciente } from "../pages/Medicos";
import { LegalPage } from "../pages/LegalPage";
import { tituloDeRuta } from "../lib/tituloPagina";
import { datosEstructurados, SITIO } from "./datosEstructurados";

export { SITIO };

export interface PaginaSitio {
  ruta: string;
  titulo: string;
  descripcion: string;
  html: string;
  datos: object | null;
}

const PAGINAS: { ruta: string; descripcion: string; elemento: ReactNode }[] = [
  {
    ruta: "/",
    descripcion:
      "Programa de estimulación cognitiva en casa para personas mayores, con o sin deterioro cognitivo, Alzheimer u otra demencia. Un plan semanal seleccionado por profesionales. Costa Rica.",
    elemento: <Landing />,
  },
  {
    ruta: "/medicos",
    descripcion:
      "Para médicos y geriatras en Costa Rica: cómo referir pacientes a IntegraMente en Casa, programa de estimulación cognitiva en el hogar con cuestionario funcional estructurado y revisión profesional.",
    elemento: <Medicos />,
  },
  {
    ruta: "/medicos/referir",
    descripcion: "Referí un paciente a IntegraMente en Casa, programa de estimulación cognitiva en el hogar en Costa Rica.",
    elemento: <ReferirPaciente />,
  },
  { ruta: "/legal/condiciones", descripcion: "Condiciones de uso de IntegraMente en Casa.", elemento: <LegalPage /> },
  { ruta: "/legal/privacidad", descripcion: "Cómo cuida IntegraMente en Casa tus datos personales y de salud.", elemento: <LegalPage /> },
  { ruta: "/legal/emergencias", descripcion: "Qué hacer ante una emergencia si usás IntegraMente en Casa en Costa Rica.", elemento: <LegalPage /> },
];

export function paginas(): PaginaSitio[] {
  return PAGINAS.map(({ ruta, descripcion, elemento }) => ({
    ruta,
    titulo: tituloDeRuta(ruta),
    descripcion,
    datos: ruta === "/" ? datosEstructurados() : null,
    html: renderToString(
      <StrictMode>
        <StaticRouter location={ruta}>
          <SaltarAlContenido />
          <Routes>
            <Route path={ruta.startsWith("/legal/") ? "/legal/:doc" : ruta} element={elemento} />
          </Routes>
        </StaticRouter>
      </StrictMode>,
    ),
  }));
}
