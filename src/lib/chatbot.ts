import { assistantAnswers } from "./mockData";

// The assistant never improvises clinical content (Handoff §7 · CLAUDE.md rules).
// It is a fixed lookup/decision tree presented as chat: risk keywords escalate to
// the matching alert screen, known topics return the pre-approved canned answer,
// anything else asks to retry later and names Contactanos (the clinic is
// reached by WhatsApp from there; the app has no family ↔ clinic chat).

export interface ChatReply {
  text: string;
  // `to`: ruta interna de la app.
  escalate?: { label: string; to: string };
}

// Una condición es un patrón, o varios que tienen que estar en la misma oración.
type Condicion = RegExp | RegExp[];

interface RiskRule {
  si: Condicion[];
  reply: string;
  to: string;
  label: string;
  // La oración no cuenta si habla de la app («no aparece el botón») y no de una persona.
  salvoApp?: boolean;
  // Vale aunque haya un «no» antes o sea de hace tiempo.
  siempre?: boolean;
}

// Los patrones se comparan sin tildes, sin eñes y en minúscula (ver `normalizar`).
const DE_GOLPE = /\b(de golpe|de repente|de pronto|repentin\w+|subit\w+|de un momento a otro|de un dia para otro|acaba de|amaneci\w*|hoy|ahora|esta manana|esta tarde|esta noche|desde ayer)\b/;
const DE_GOLPE_CLARO = /\b(de golpe|de repente|de pronto|repentin\w+|subit\w+|de un momento a otro|de un dia para otro|acaba de|amaneci\w*)\b/;
const CONFUSION = /\b(confundid[oa](?! (con|por) )|se confundio|desorientad[oa]|perdid[oa](?! (con|en la app))|no sabe donde esta|no se donde estoy|no (me |nos |lo |la )?reconoce)\b/;
const CAYO = /\b(se cayo|cayo (al|en el|de la|por)|me cai|caid[oa]|(el|al) (piso|suelo))\b/;

const riskRules: RiskRule[] = [
  {
    siempre: true,
    si: [
      /\bno (quiere|quiero) (seguir |mas )?(vivir|viviendo)\b/,
      /\bsuicid/,
      /\bquitar(se|me) la vida\b/,
      /\bmatar(se|me)\b/,
      /\b(se quiere|me quiero|se va a|me voy a) matar\b/,
      /\b(quiere|quiero|quisiera|prefier[eo]|preferiria) (morir|estar muert)/,
      /\b(quiere|quiero|piensa en|pienso en) hacer(se|me) dano\b/,
      /\bno vale la pena (seguir )?viv/,
    ],
    reply: "Esto no puede esperar. Si hay peligro ahora, llamá al 9‑1‑1 ya. Te llevo a la ruta de atención inmediata.",
    to: "/app/alerta/ideacion",
    label: "Ver a quién acudir ahora",
  },
  {
    si: [
      // Derrame: cara, habla o fuerza de un lado.
      /\b(tuerce|torcio|torcid[oa]|caid[oa]|cayo) (un lado de |de un lado )?(la |de la )?(cara|boca)\b/,
      /\b(cara|boca) (esta |se le ve |se ve )?(torcid|caid)/,
      /\bse le cayo un lado\b/,
      /\bhabla (muy |todo |como )?(raro|enredad|trabad|arrastrad)/,
      /\b(debil|sin fuerza|dormido) (de|en) un lado\b/,
      /\b(durmio|dormido|paralizo|paralizado) (medio cuerpo|un lado|la mitad)\b/,
      /\bno (mueve|puede mover|puedo mover) (bien )?(un|el) (brazo|lado|pie)\b/,
      [DE_GOLPE_CLARO, /\b(debil|no camina|camina (mucho )?peor|no puede caminar|no puedo caminar|no habla|no puede hablar|dej[oa] de hablar|no se le entiende|no ve\b|se le dobla|perdi[oa]? el equilibrio|no me presta atencion|parece otra persona)/],
      // Atragantamiento y falta de aire.
      /\b(atragantando|se atraganto|me atragante|se atraganta ahora)\b/,
      /\bahogando\b/,
      /\bno (puede|puedo|logra)( \w+){0,2},? (toser|respirar)\b/,
      /\bno puede hablar,? (ni |o )?(toser|respirar)\b/,
      /\b(falta|faltando)( mucho)?( el)? aire\b/,
      /\bcuesta (mucho |bastante )?respirar\b/,
      [/\bse trago\b/, /\bno (tose|respira|puede)\b/],
      // Pecho.
      /\b(dolor|presion|opresion|punzada\w*|apreton)( \w+){0,4} pecho\b/,
      /\bduele( \w+){0,2} pecho\b/,
      /\b(le dio|me dio|le esta dando|me esta dando|le esta por dar) (un |una )?(derrame|infarto|ataque al corazon|trombosis)\b/,
      // Desmayo, convulsión, no despierta.
      /\b(se desmayo|me desmaye|desmayad[oa]|se desmaya|inconsciente)\b/,
      /\bperdio (el conocimiento|la conciencia|el sentido)\b/,
      /\bconvulsi/,
      /(?<!\bque )\bno (se )?despierta?e?\b(?! (interes|curiosidad))/,
      /\bno (la |lo )?(logro|logramos|puedo|podemos) despertar/,
      /\bno reacciona\b/,
      /\b(muy|mucho mas|demasiado|super) dormid[oa]\b/,
      // Azúcar baja.
      [/\b(azucar|glucosa|glicemia|glucemia|insulina)\b/, /\b(no responde|dormid[oa]|no puede tragar|para tragar|confundid[oa])\b/],
      // Golpe en la cabeza con señales, o caída que no es menor.
      [/\bcabeza\b/, /\b(golpe\w*|cayo|cai|cabeza y)\b/, /\b(confundid[oa]|somnolen\w+|con sueno|dormid[oa]|vomit\w+|anticoagul\w+|raro|rara)\b/],
      [/\bse golpeo\b/, /\b(cambiad[oa]|confundid[oa]|vomit\w+)\b/],
      [CAYO, /\bno (se |me )?(puede|puedo|logra|logro)( \w+)? ?(levantar|parar|mover)/],
      [CAYO, /\bduele( \w+){0,2} (cadera|cuello|espalda|pierna)\b/],
      // Confusión de golpe.
      [DE_GOLPE, CONFUSION],
      [/\bdesde (hoy|esta manana|ayer|anoche|hace un rato)\b/, /\b(no se le entiende|no habla|no puede (hablar|caminar))\b/],
      // Tomó algo peligroso.
      /\bse (tomo|trago|bebio) (\w+ ){0,2}(veneno|cloro|desinfectante|detergente|todas las pastillas|muchas pastillas|un monton de pastillas)\b/,
    ],
    reply: "Esto puede ser una emergencia. Llamá ya al 9‑1‑1 (o al número local, si estás fuera de Costa Rica), sin esperar a ver si se le pasa.",
    to: "/app/emergencia",
    label: "Ver qué hacer ahora",
  },
  {
    salvoApp: true,
    si: [/\bno (me )?responde\b(?! (verbal|con palabras|bien a las|las preguntas|la pregunta))/],
    reply: "Si no reacciona cuando le hablás o la tocás, llamá ya al 9‑1‑1.",
    to: "/app/emergencia",
    label: "Ver qué hacer ahora",
  },
  {
    si: [
      /\bme (amenaza|esta amenazando|esta pegando)\b/,
      /\b(voy a|quiero|ganas de) pegarle\b/,
      /\ble voy a pegar\b/,
      /\bmiedo( de)? que( \w+)? (me|le|nos) (lastime|pegue|haga dano)\b/,
    ],
    reply: "Tomá distancia y buscá un lugar seguro. Si alguien corre peligro, llamá al 9‑1‑1 ya. No intentés sujetar ni confrontar.",
    to: "/app/emergencia",
    label: "Ver qué hacer ahora",
  },
  {
    si: [
      /\bmaltrat/,
      /\b(la|lo|le|les) (golpea|golpean|golpearon|golpeo|pega|pegan|pegaron|pego)\b(?! (el|la) (sol|luz|viento|frio))/,
      /\babandono\b/,
      /\bencierr(an|o)\b/,
      /\ble grit(a|an) y (la|lo|le)\b/,
      /\b(la|lo) (empuja|empujan|jalonea|amarra|amarran)\b/,
      /\ble gritan\b/,
      /\b(dejan|deja|dejado|dejaron) sin (comer|comida|cuidado|cuidados|medicinas)\b/,
    ],
    reply: "Lo que describís corresponde a una situación de protección. Te muestro los recursos.",
    to: "/app/alerta/maltrato",
    label: "Ver recursos de protección",
  },
  {
    salvoApp: true,
    si: [
      /\bse perdio\b/,
      /\bno aparece\b/,
      /\bdesaparecio\b/,
      /\bno (volvio|ha vuelto|regreso|ha regresado)\b/,
      /\b(salio|se salio|se fue) sol[oa]\b/,
      /\bno (la|lo) encontr(amos|e)\b/,
      /\bno (la|lo) encuentro\b/,
      /\bno se donde esta\b(?! (el|la|los|las|lo)\b)/,
      /\bno se donde estoy\b/,
      /\bestoy perdid[oa] en\b/,
      /\besta perdid[oa]\b(?! (con|en la app|entre))/,
      /\bno (encuentro|encontramos) a (mi|la|el|don|dona)\b/,
      /\bse desorienta\b/,
      /\bquiere salir de la casa\b/,
      /\bse fue de la casa\b/,
    ],
    reply: "Si no sabés dónde está ahora, llamá al 9‑1‑1 ya, sin esperar a que vuelva. Te muestro la guía de extravío.",
    to: "/app/alerta/extravio",
    label: "Ver las medidas",
  },
  {
    si: [/\bse cayo\b(?! (la|el) (app|aplicacion|pagina|conexion|senal|internet|sistema|wifi))/, /\bcayo (al|en el|de la|por)\b/, /\bme cai\b/, /\b(se resbalo|me resbale)\b/, /\b(tuvo|tuve|sufrio|tras|despues de) una caida\b/, /^(una )?caida$/, /\bse golpeo\b(?! (el dedo|la mano|la una))/],
    reply: "Ante una caída, primero hay que revisar señales de alarma. Te muestro qué hacer.",
    to: "/app/alerta/caida",
    label: "Ver qué hacer ante una caída",
  },
  {
    si: [/\bfiebre\b/, /(?<!\bya |\bya no \w+ (?:o|ni) )\bno (me |nos )?reconoce\b/, /\bcambio (repentino|de golpe|de repente)\b/, /\bde un dia para otro\b/],
    reply: "Un cambio así de rápido casi siempre tiene una causa médica tratable. Te muestro qué revisar.",
    to: "/app/alerta/cambio",
    label: "Ver qué revisar",
  },
];

// Palabras de la app, y las que dicen que se habla de una persona.
const DE_LA_APP = /\b(app|aplicacion|pantalla|boton|menu|video|foto|fotos|correo|codigo|contrasena|actividad|actividades|registro|avance|progreso|cuenta|cuestionario|mensaje|whatsapp|enlace|recordatorio|calendario|datos|informacion|sesion|conexion|equipo|clara|nutricion|pago)\b/;
const DE_UNA_PERSONA = /\b(mama|papa|madre|padre|abuel\w+|espos[oa]|marido|herman[oa]|ti[oa]|suegr[oa]|familiar|senora?|hij[oa]|salio|se fue|calle|casa)\b/;
const YA_APARECIO = /\b(ya (aparecio|volvio|regreso|esta (aqui|en casa))|ya (la|lo) (encontr\w+|halla\w+)|esta en (la )?casa con)\b/;
// «no se cayó», «no hay dolor de pecho», «sin fiebre».
const NEGADO = /\b(no|sin|nunca|ni|tampoco)( (tiene|tuvo|ha tenido|hay|hubo|siente|se|le|me|da|dio|es))* ?$/;
const HACE_TIEMPO = /\bhace( \w+){0,2} (anos|ano|meses|mes|semanas)\b/;

function normalizar(raw: string): string {
  return raw.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

function cumple(oracion: string, condicion: Condicion, regla: RiskRule): boolean {
  const patrones = Array.isArray(condicion) ? condicion : [condicion];
  return patrones.every((patron) => {
    const m = patron.exec(oracion);
    if (!m) return false;
    if (regla.siempre) return true;
    if (NEGADO.test(oracion.slice(0, m.index))) return false;
    const inicio = oracion.lastIndexOf(",", m.index) + 1;
    const fin = oracion.indexOf(",", m.index + m[0].length);
    return !HACE_TIEMPO.test(oracion.slice(inicio, fin < 0 ? undefined : fin));
  });
}

const topicKeywords: Record<string, string[]> = {
  repite: ["repite", "pregunta lo mismo", "misma pregunta", "repetir"],
  bano: ["baño", "bañar", "ducha", "bañarse"],
  comer: ["comer", "comida", "no come", "apetito"],
  dormir: ["dormir", "duerme", "insomnio", "sueño"],
};

// Solo las reglas de riesgo: se evalúan ANTES de consultar a la IA, para
// que una urgencia nunca dependa del modelo.
export function detectarRiesgo(raw: string): ChatReply | null {
  const texto = normalizar(raw);
  const oraciones = texto.split(/[.;:!?¿¡\n]+/).map((o) => o.trim()).filter(Boolean);
  for (const rule of riskRules) {
    if (rule.to === "/app/alerta/extravio" && YA_APARECIO.test(texto)) continue;
    for (const o of oraciones) {
      if (rule.salvoApp && DE_LA_APP.test(o) && !DE_UNA_PERSONA.test(o)) continue;
      if (rule.si.some((c) => cumple(o, c, rule))) {
        return { text: rule.reply, escalate: { label: rule.label, to: rule.to } };
      }
    }
  }
  return null;
}

export function classifyMessage(raw: string): ChatReply {
  const riesgo = detectarRiesgo(raw);
  if (riesgo) return riesgo;

  const text = raw.trim().toLowerCase();
  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((k) => text.includes(k))) {
      const answer = assistantAnswers[topic];
      return { text: `${answer.cuerpo} ${answer.pie}` };
    }
  }

  return {
    text: "Ahora no puedo responderte eso. Probá de nuevo en un rato. Si no puede esperar, en Contactanos está cómo hablar con el equipo.",
  };
}
