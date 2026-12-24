// Datos para buscadores (schema.org). Salen de los mismos textos que se ven
// en la portada: nunca agregar acá algo que la página no diga (ni reseñas,
// ni cifras, ni resultados de salud).
import { contacto, equipo, preguntas, programasHome } from "../lib/landingContenido";
import { programas } from "../lib/programasData";

export const SITIO = "https://encasa.integramentecr.com";

export function datosEstructurados(): object {
  const auto = programas.find((p) => p.id === "autoguiado")!;
  const organizacion = `${SITIO}/#organizacion`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizacion,
        name: "IntegraMente",
        url: `${SITIO}/`,
        logo: `${SITIO}/marca/logotipo.png`,
        email: contacto.correo,
        telephone: contacto.telefono,
        areaServed: { "@type": "Country", name: "Costa Rica" },
        sameAs: [contacto.instagram, contacto.facebook],
        employee: equipo.map((m) => ({ "@type": "Person", name: m.nombre, jobTitle: m.cargo ?? m.area })),
      },
      {
        "@type": "WebSite",
        "@id": `${SITIO}/#sitio`,
        name: "IntegraMente en Casa",
        url: `${SITIO}/`,
        inLanguage: "es-CR",
        publisher: { "@id": organizacion },
      },
      {
        "@type": "WebApplication",
        name: "IntegraMente en Casa",
        url: `${SITIO}/`,
        inLanguage: "es-CR",
        applicationCategory: "HealthApplication",
        operatingSystem: "Web",
        description: preguntas.find((q) => q.p === "¿Qué es IntegraMente en Casa?")!.r,
        publisher: { "@id": organizacion },
        offers: {
          "@type": "Offer",
          name: programasHome.autoguiado.nombre,
          description: `${programasHome.autoguiado.descripcion} ${programasHome.autoguiado.prueba}.`,
          price: auto.precio.replace(/\D/g, ""),
          priceCurrency: "CRC",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITIO}/#preguntas`,
        mainEntity: preguntas.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
      },
    ],
  };
}
