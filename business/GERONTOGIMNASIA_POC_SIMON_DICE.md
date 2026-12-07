# Gerontogimnasia con cámara en En Casa, POC: «Simón dice»

Especificación para Claude Code. IntegraMente en Casa, repo `integramente_app`.

## 0. Cómo usar este documento

1. Este POC lleva a la web app (y a la app Capacitor) el juego **Simón dice** que ya funciona en IntegraMovimiento (iOS, repo hermano `../integramente_vision_framework`). Es la **primera actividad de gerontogimnasia con cámara** de En Casa. No se construye ninguna otra actividad de movimiento en esta fase.
2. **Fuente de verdad del comportamiento:** el código Swift de `../integramente_vision_framework/IntegraMente/Features/Simon/` y su documento `docs/ACTIVIDADES_PATRON_SIMON.md`. Antes de escribir código, leé completos:
   - `Features/Simon/SimonMoves.swift` (catálogo, `SimonDetector`, `diagnose`, `isAtRest`)
   - `Features/Simon/SimonGame.swift` (máquina de estados, tiempos, pistas, resultados)
   - `Features/Simon/ClaraVoice.swift` (frases de Clara, fuente única)
   - `Vision/PoseFrame.swift`, `Vision/BodyMetrics.swift`, `Vision/PositionCoach.swift`, `Model/ReachEnvelope.swift` (`ReachGeometry.palm`)
   - `Resources/ClaraSimon/` (140 audios mp3 + `manifest.json`)
3. **Fuente de verdad de la estructura y las reglas de En Casa:** este repo. Leé `business/ACTIVIDADES_INTERACTIVAS.md` (sección 2, reglas no negociables), `business/ACTIVIDADES_FASE_2.md`, `src/lib/actividades/contrato.ts`, `src/lib/actividades/registroJuego.ts`, `src/components/actividades/interactivas/Marco.tsx` y `src/components/ui/ResourceDetailView.tsx` (`MaterialDeApoyo`).
4. Si el Swift y este documento chocan en **cómo detectar un movimiento**, gana el Swift. Si chocan en **qué se muestra o se guarda en En Casa**, gana este documento (la sección 2 lista cada adaptación).
5. Un paso por commit (sección 9). Pruebas con `npm test` en cada paso. No hagas push sin que Rodolfo lo pida.
6. Las decisiones de la sección 11 son de Rodolfo y del equipo. Si una bloquea, preguntá; si no, usá el valor por defecto que está escrito.
7. Sin guiones largos en textos de la interfaz ni en comentarios nuevos.

## 1. Qué valida este POC

El objetivo no es tener muchas actividades: es comprobar, con una sola actividad conocida, que el movimiento con cámara funciona **en casa, en los dispositivos de las familias de Costa Rica y sin terapeuta al lado**.

Preguntas que el POC tiene que contestar (sección 10 dice cómo medirlas):

| # | Pregunta | Por qué importa |
|---|---|---|
| P1 | ¿MediaPipe en el navegador corre fluido en un Android de gama media? | En Costa Rica Android tiene cerca del 69 % del móvil frente a 31 % de iOS. La capa casera tiene que ser web. |
| P2 | ¿La familia logra colocar el dispositivo y a la persona en menos de 2 minutos? | Es la principal queja de las personas mayores en apps de ejercicio con cámara. |
| P3 | ¿La detección de MediaPipe coincide con lo que ve una persona observadora? | La validación publicada es casi toda en adultos jóvenes; hay que medir en nuestra población. |
| P4 | ¿Las personas aceptan la cámara si saben que no se graba nada? | Hay personas mayores que abandonan apps porque «la cámara está encendida». |
| P5 | ¿El patrón de Simón dice se sostiene sin terapeuta (voz de Clara, pistas, sin castigo)? | Es la base para todas las actividades de movimiento que vienen. |

### Dentro del alcance

- Capa de pose web con MediaPipe Pose Landmarker, procesada en el dispositivo.
- Port de la lógica de Simón dice (movimientos, detector, pistas, máquina de estados) a TypeScript puro y probado.
- Escenario en modo espejo: video de la cámara con marcas sobre el cuerpo, ruleta y tarjeta de la orden, nada en el centro.
- Voz de Clara con los audios pregrabados del repo iOS.
- Asistente de preparación (encuadre y seguridad) y modo **sin cámara**.
- Recurso nuevo en la Biblioteca, configurable por la clínica, asignable solo por el equipo.
- Permisos de cámara en iOS y Android (Capacitor).
- Telemetría técnica mínima (sin desempeño) y una herramienta de depuración para el equipo.

### Fuera del alcance (va en `GERONTOGIMNASIA_FASE_2.md`)

- Motor de actividades declarativo compartido con iOS.
- Baseline personal del consultorio aplicado en casa y prescripción «apta para casa» como datos.
- Sincronización de sesiones del iPad del consultorio con Supabase.
- Cualquier otra actividad de movimiento (café, sombrillas, hamaca, carretas, etc.).
- Guardar resultados por ronda en el servidor.
- Pruebas funcionales (levantarse de la silla): siguen solo en el consultorio, en iOS.

## 2. Adaptaciones de IntegraMovimiento a En Casa

En el consultorio hay un terapeuta y el juego puede tener puntos. En casa rigen las reglas de `ACTIVIDADES_INTERACTIVAS.md`. Esta tabla es obligatoria:

| Elemento en iOS (consultorio) | En En Casa (POC) | Motivo |
|---|---|---|
| Puntos, «+150», rachas, «Tu mejor: N», récord por paciente | **No existen.** Ni en pantalla ni en memoria persistente | Regla 2.1: sin puntajes, rachas ni récords |
| Frases `streak-3` a `streak-10`, `end-record` | **No se usan** | Hablan de rachas y marcas |
| Frases `fast-1` a `fast-3` («¡Rapidísimo!») | **No se usan.** Solo `ok-1` a `ok-6` | Evitar el mensaje de velocidad en casa |
| Frases `timeout-1`, `timeout-2` («Se acabó el tiempo») | Se reemplazan por frases nuevas neutras (sección 6.4) | Regla 2.3 |
| Cierre `end-great` / `end-ok` según el porcentaje de aciertos | Siempre `end-great` | El cierre no depende del desempeño |
| Subida automática de nivel (4 aciertos seguidos) y frases `levelup-2`, `levelup-3` | **Desactivada.** El nivel lo fija la clínica | Regla 2.1: sin niveles alcanzados. El ajuste de nivel ya existe con `nivelSugerido.ts` |
| Niveles 1, 2, 3 | `suave` = 1, `medio` = 2, `retador` = 3 | Mismo vocabulario que el resto de actividades (`contrato.ts`) |
| Barra de tiempo que se vacía | **No se muestra.** El reloj existe pero es interno y más largo (sección 5.3) | Regla 2.3. Excepción documentada en la decisión D1 |
| Sonido `oops` | **No existe** | Regla 2.2: sin sonidos de error |
| Marca terracota con cruz en la parte equivocada | Anillo **mostaza** sin cruz, más el texto de la pista | Regla 2.2: mostaza, nunca rojo ni X |
| Confeti en rachas | Solo en el cierre, liviano, y nunca con `prefers-reduced-motion` | Sin rachas en casa |
| `liveStats`, nota JSON por ronda, `SimonErrorCard` | **Nada se guarda.** Solo telemetría técnica (sección 7) | Regla 2.1: no guardar desempeño |
| Registro de la sesión en SwiftData | El registro Sí / En parte / No lo hace la familia con `RegistroJuegoContexto` | Regla de producto de En Casa |
| Botón «omitir» del terapeuta | Botón «Pasar a la siguiente» siempre visible (no cuenta como nada) | Sin terapeuta, la familia decide |
| Calibración de rodillas del consultorio (`KneeLift`) | Sin calibración: meta fija de 0,16 anchos de hombro, igual que iOS sin calibrar. Las referencias de reposo se toman en vivo | El baseline del consultorio llega en la Fase 2 |
| Apple Vision 2D (19 puntos) | MediaPipe Pose Landmarker (33 puntos), mapeado a los mismos nombres | Corre en navegador y en Android |

Lo que **se conserva tal cual**: los 23 movimientos, las ruletas por nivel, el detector y sus umbrales, `diagnose` con sus pistas, el reposo antes de cada orden, las referencias neutras en vivo, «nunca el mismo movimiento dos veces seguidas», las dos primeras rondas siempre «de verdad», nunca dos trampas seguidas, la corrección de lado en nivel suave, la ayuda silenciosa tras 2 fallos, el reloj que arranca 0,2 s después de que Clara termina y se congela si vuelve a hablar, y las fichas de voz (un aviso de fin tardío se ignora).

## 3. Reglas de esta actividad

Todas las de `ACTIVIDADES_INTERACTIVAS.md` sección 2 siguen vigentes, con estas precisiones:

1. **Solo sentado.** Simón dice en casa se juega siempre sentado. Ninguna consigna ni mensaje pide pararse, girar fuerte ni moverse de la silla. Si hay que acomodar algo, lo hace la persona acompañante.
2. **La imagen no sale del dispositivo.** Ningún fotograma se sube, se graba ni se guarda. El modelo y los archivos de MediaPipe se sirven desde la propia app (nada de CDN en tiempo de uso), así la cámara funciona sin red de por medio.
3. **La cámara es opcional.** Si la persona no quiere cámara, o el dispositivo no da el rendimiento, la actividad se hace igual en modo sin cámara (sección 5.7).
4. **Perder el seguimiento nunca es un fallo.** Si la cámara deja de ver bien a la persona, el reloj se congela y la ronda espera. Nunca termina como «sin tiempo» por un problema de detección.
5. **Una sola voz a la vez.** Durante el juego habla Clara. La colocación se avisa solo en pantalla.
6. **Nada en el centro.** Con la actividad en marcha, el centro de la pantalla es de la persona.
7. **Sin afirmaciones de salud.** Nada de «mejora tu equilibrio» o «previene caídas». La función clínica es un metadato interno.
8. **Botón «Parar» siempre visible y grande** (además de «Terminar por hoy»). Detiene voz, cámara y juego al instante.
9. **Voseo costarricense**, cálido y adulto. El error se nombra con «Ups» y lo que correspondía. Nunca «mal» ni «incorrecto».

## 4. Arquitectura

### 4.1 Dónde vive cada cosa

```
src/lib/movimiento/
  pose/
    tipos.ts          Joint, Side, PoseFrame (port de PoseFrame.swift)
    mediapipe.ts      Carga de PoseLandmarker y mapeo de landmarks a Joint
    suavizado.ts      Filtro One Euro por articulación
    metricas.ts       Port de BodyMetrics y ReachGeometry.palm
    encuadre.ts       Port de PositionCoach.assess (perfil seated)
  simon/
    movimientos.ts    Catálogo SimonMove (rawValue idénticos al Swift), ruletas, mirror, family, joints, consignas
    detector.ts       Parts, detect, diagnose, isAtRest
    reglas.ts         Tiempos por nivel de En Casa (sección 5.3)
    juego.ts          Máquina de estados pura (sin React, sin DOM)
    frases.json       Frases de Clara para En Casa (fuente única, sección 6)
    def.ts            DefMovimiento: nombre, área, campos editables, validar, resumen
  claraAudio.ts       Reproductor de audios pregrabados con fichas de voz
  sonidos.ts          Earcons con Web Audio: spin, rep, win (sin oops)
  telemetria.ts       Resumen técnico de la sesión (sección 7)
src/components/actividades/movimiento/
  ActividadMovimiento.tsx   Contenedor: consentimiento, preparación, juego, cierre
  Preparar.tsx              Asistente de colocación y seguridad
  EscenarioSimon.tsx        Video espejado, marcas, ruleta, tarjeta, cierre
  SinCamara.tsx             Modo sin cámara
  Depuracion.tsx            Capa de depuración solo para el equipo
public/movimiento/
  mediapipe/                wasm de @mediapipe/tasks-vision (copiados en el build)
  modelos/                  pose_landmarker_lite.task y pose_landmarker_full.task
  clara/simon/              clara-<clave>.mp3 + manifest.json
scripts/clara/
  generar_clara_movimiento.py
```

### 4.2 Contrato del recurso

Agregá a `ResourceExtras` (en `src/lib/mediaResources.ts`) un modo nuevo. No reutilices `modo: "interactiva"`: esas actividades viven dentro de `Marco.tsx` (un ejercicio por vez, solo toques) y Simón dice necesita su propio contenedor a pantalla completa.

```ts
export interface ExtrasMovimiento {
  modo: "movimiento";
  tipo: "simon-dice";           // en la Fase 2 habrá más tipos
  version: number;              // 1
  nivel?: Nivel;                // "suave" | "medio" | "retador" (de contrato.ts). Por defecto "suave"
  rondas?: number;              // 6 a 12. Por defecto 8
  trampas?: boolean;            // por defecto true
  correccionDeLado?: boolean;   // por defecto true (solo aplica en suave)
  requiereConsultorio: true;    // siempre true en esta fase (sección 8.3)
}
```

`def.ts` sigue la forma de `DefActividad` en lo que aplica: `tipo`, `version`, `nombre` («Simón dice»), `area` («Gerontogimnasia»), `funcion` (metadato interno: «Movilidad de miembros superiores e inferiores sentado, lateralidad, atención y control inhibitorio (doble tarea cognitivo-motora)»), `campos` (para el editor de la clínica), `validar` y `resumen`. No tiene `generar`: las rondas se eligen en vivo.

### 4.3 Integración en la interfaz existente

- `MaterialDeApoyo` en `ResourceDetailView.tsx`: agregá la rama `extras.modo === "movimiento"` que carga `ActividadMovimiento` con `lazy` (igual que `ActividadInteractiva`). MediaPipe y los audios **solo** se descargan al tocar «Empezar», nunca al abrir el detalle.
- Cierre y registro: `ActividadMovimiento` lee `RegistroJuegoContexto` exactamente como `Marco.tsx`. Si hay contexto (actividad de hoy sin registrar), el cierre pregunta «¿Cómo le resultó?» y «¿Lo pudieron hacer?» y guarda. Si no hay contexto (Biblioteca, vista previa de la clínica), no guarda nada. **Nunca** se preselecciona ni se sugiere una respuesta a partir de lo que vio la cámara.
- Portada para las tarjetas de la Biblioteca: una ilustración propia de la escena (sección 5.6), sin rostros, siguiendo el estilo de `pueblo/Ornamento.tsx` y `paleta.ts`.
- Editor de la clínica: revisá `EditorActividadInteractiva.tsx` y `NivelInteractivo.tsx`. Si se pueden reutilizar con los `campos` de `def.ts`, reutilizalos; si no, creá `EditorMovimiento.tsx` con: nivel (con una línea que explica cada uno), rondas, trampas sí/no, corrección de lado sí/no.
- Vistas de familiar y participante (`pages/familiar/Actividad.tsx`, `pages/participante/Actividad.tsx`): deben funcionar sin cambios si la rama de `MaterialDeApoyo` está bien hecha. Verificalo.

### 4.4 Capa de pose (MediaPipe)

**Paquete:** `@mediapipe/tasks-vision`, `PoseLandmarker`, `runningMode: "VIDEO"`, `numPoses: 1`, `minPoseDetectionConfidence: 0.5`, `minPosePresenceConfidence: 0.5`, `minTrackingConfidence: 0.5`. Delegado `GPU` y, si falla al crear, `CPU`.

**Archivos propios, no CDN:** copiá los `.wasm` del paquete a `public/movimiento/mediapipe/` en el build (script en `package.json` o plugin de Vite) y descargá una sola vez los modelos `pose_landmarker_lite.task` y `pose_landmarker_full.task` a `public/movimiento/modelos/`. Fijá la versión del paquete (sin `^`). Asegurate de que `cap sync` los incluya en las apps nativas.

**Elección de modelo:** escritorio y tablets: `full`. Teléfonos: `lite`. Durante los primeros 2 s de la preparación medí los fps reales: si `full` da menos de 15 fps, pasá a `lite`; si `lite` da menos de 10 fps, ofrecé el modo sin cámara (sección 5.7) con un mensaje sin culpa: «Este dispositivo va un poco lento para la cámara. Podemos jugar sin cámara.»

**Cámara:** `getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })`, con respaldo a 640x480. Detené todos los tracks al salir, al pausar la app (`visibilitychange` y `App` de Capacitor) y al desmontar.

**Bucle:** `requestVideoFrameCallback` donde exista; si no, `requestAnimationFrame`. `detectForVideo(video, timestampMs)` con un timestamp monótono. El juego se actualiza en **cada** cuadro de animación con la última pose disponible, así el reloj avanza aunque falte un cuadro de pose.

**Mapeo de landmarks a las articulaciones de Vision** (índices de BlazePose):

| Joint (nombre canónico, igual que Swift) | MediaPipe |
|---|---|
| `nose` | 0 |
| `leftShoulder` / `rightShoulder` | 11 / 12 |
| `leftElbow` / `rightElbow` | 13 / 14 |
| `leftWrist` / `rightWrist` | 15 / 16 |
| `leftHip` / `rightHip` | 23 / 24 |
| `leftKnee` / `rightKnee` | 25 / 26 |
| `leftAnkle` / `rightAnkle` | 27 / 28 |
| `neck` | punto medio de 11 y 12 (MediaPipe no lo trae). Confianza = mínimo de los dos |
| `root` | punto medio de 23 y 24. Confianza = mínimo de los dos |

- **Confianza:** usá `visibility` de cada landmark. Igual que `PoseFrame.reliable(minConfidence: 0.45)`: para decidir (detectar, medir) solo cuentan los puntos con visibilidad ≥ 0,45 y que no estén «sostenidos» del cuadro anterior; para dibujar se puede sostener el último punto hasta 300 ms.
- **Espacio espejado:** MediaPipe devuelve coordenadas sobre la imagen sin espejar. Convertí `x' = 1 - x` para que la derecha de la persona quede a la derecha de la pantalla, igual que en iOS. Los nombres izquierda/derecha de MediaPipe ya son los anatómicos de la persona: **no** los intercambies. Escribí una prueba con un fixture que lo demuestre (brazo derecho arriba en la imagen cruda → `rightWrist` con `x'` mayor que `nose.x'`).
- **`aspect`:** ancho / alto del video real (no del elemento en pantalla). Todas las distancias usan `distance()` corregida por aspecto, como `PoseFrame.distance`.
- **Suavizado:** filtro One Euro por articulación y eje (`minCutoff` 1,2, `beta` 0,02, `dCutoff` 1,0 como punto de partida; dejalos en constantes con comentario). El detector y el juego usan la pose suavizada; el dibujo también.
- **Factor por motor:** Vision y MediaPipe no ubican las articulaciones en el mismo punto exacto. En el POC usá los umbrales del Swift sin cambios y agrupalos en `reglas.ts` como constantes con nombre, para poder ajustarlos con los datos de la validación (sección 10). No inventes ajustes antes de medir.

### 4.5 Port de la lógica (TypeScript puro)

- `movimientos.ts`, `detector.ts` y `juego.ts` no importan React ni tocan el DOM. Reciben `PoseFrame`, `now` (segundos) y eventos de voz; devuelven estado. Así se prueban con `tsx --test` y con un reloj falso.
- Mantené los mismos nombres de movimientos que el Swift (`rightArmUp`, `leftHandRightKnee`, etc.) y las mismas claves de frases. En cada función portada dejá un comentario corto con su origen («Port de SimonDetector.diagnose»).
- `juego.ts` expone algo así:

```ts
interface EstadoSimon {
  fase: "intro" | "girando" | "listo" | "orden" | "resultado" | "pausaSeguimiento" | "terminado";
  ronda: number;              // para «Ronda 3 de 8» (progreso neutro, sin aciertos)
  rondas: number;
  movimiento: SimonMove | null;
  esSimon: boolean;
  angulosRuleta: { actual: number };  // para dibujar la ruleta
  progresoSostener: number;   // 0..1, solo para la animación de «sostené»
  marcas: { joints: Joint[]; tipo: "bien" | "ajustar"; desde: number } | null;
  pista: { texto: string; tipo: "falta" | "equivocada" } | null;
  vozPendiente: { clave: string; ficha: number } | null; // el contenedor la reproduce y avisa al terminar
}
crearJuego(config, azar): JuegoSimon
juego.actualizar(pose: PoseFrame | null, now: number, seguimientoOk: boolean): EstadoSimon
juego.vozTermino(ficha: number, now: number): void
juego.pasar(now: number): void      // «Pasar a la siguiente»
juego.terminar(now: number): void   // «Terminar por hoy» y «Parar»
```

- El azar entra por parámetro (usá `src/lib/actividades/azar.ts`) para que las pruebas sean deterministas.
- **No** portes `points`, `streak`, `bestStreak`, `best`, `newRecord`, `levelStreak`, `pendingLevelUp`, `liveStats` ni `ActivityResult`. `consecutiveFails` y `assist` sí se portan (ayuda silenciosa).
- Los resultados de ronda (`ok`, `fixed`, `avoided`, `side`, `part`, `caught`, `wrong`, `almost`, `timeout`, `skipped`) se calculan igual que en Swift porque eligen la frase de Clara, pero **no se acumulan ni se guardan**. La única excepción es la capa de depuración (sección 7.2), que los guarda en memoria y solo los exporta a mano.

## 5. Comportamiento

### 5.1 Flujo completo

```
Detalle del recurso → «Empezar» → Aviso de cámara (primera vez) → Seguridad → Preparar (encuadre en vivo)
  → Juego: intro → [ruleta → listo → orden → resultado] × rondas → cierre
  → Registro (si hay contexto) → volver
```

Con «Jugar sin cámara» en cualquier punto antes del juego: Seguridad → Juego sin cámara → cierre → registro.

### 5.2 Aviso de cámara (primera vez en el dispositivo)

Pantalla con ilustración, sin rostros. Texto UI:

- Título: «Simón dice con la cámara»
- Cuerpo: «Clara te va a decir qué movimiento hacer y la cámara la ayuda a ver si salió. La cámara solo mira tus movimientos. No se graba nada y la imagen no sale de este dispositivo.»
- Botones: «Usar la cámara» (principal) y «Jugar sin cámara».

Recordá la elección en `localStorage` por dispositivo (envuelto en `try/catch`). Si el navegador niega el permiso, mostrá cómo habilitarlo según la plataforma (iOS, Android, navegador de escritorio) y ofrecé «Jugar sin cámara». Nunca insistas más de una vez por sesión.

### 5.3 Tiempos por nivel en En Casa

Valores por defecto (decisión D1). Todos en `reglas.ts`.

| | Suave | Medio | Retador |
|---|---|---|---|
| Ruleta del Swift | `wheel(level: 1)` | `wheel(level: 2)` | `wheel(level: 3)` |
| Para responder, desde que Clara termina (interno, no se muestra) | 12 s | 9 s | 7 s |
| Quedarse quieto en una trampa | 6 s | 5 s | 5 s |
| Sostener para que cuente | 0,7 s | 0,6 s | 0,5 s |
| Pausa entre la ruleta y la orden | 1,2 s | 0,8 s | 0,5 s |
| Giro de la ruleta | 2,6 s | 2,1 s | 1,7 s |
| Probabilidad de trampa (si están activas) | 15 % | 25 % | 30 % |
| Corrección de lado completo (una vez por ronda) | Sí, si `correccionDeLado` | No | No |

Además, igual que en Swift:

- **Ayuda silenciosa:** 2 fallos seguidos suman 2,5 s a la ventana hasta el próximo acierto.
- **Corrección:** cada pista de «parte equivocada» suma 2 s; la corrección de lado en suave suma 3 s.
- **El reloj se congela** mientras Clara habla y mientras el seguimiento no es confiable (sección 5.5).
- **Persistencias:** lado al revés 0,5 s; parte equivocada 0,5 s; parte que falta 1,3 s; otro movimiento 1,0 s; trampa 80 % del tiempo de sostener. Máximo 3 pistas por ronda, sin repetir.
- **Reposo antes de cada orden:** 0,4 s quieto; si no baja los brazos tras 1,4 s, Clara dice `rest` una vez; tope 6 s.
- El sostener es 0,1 s más largo que en iOS porque MediaPipe tiembla más entre cuadros. Ajustalo con la validación.

### 5.4 Asistente de preparación

Primero, **seguridad** (una pantalla, con casillas que hay que tocar):

- «Una silla firme, sin ruedas y sin brazos que estorben.»
- «Los pies apoyados en el piso.»
- «Sin alfombras sueltas ni objetos alrededor.»
- «Alguien de la familia cerca la primera vez.» (recomendado, no obligatorio)

Después, **colocación** con la cámara encendida y la persona en el video espejado:

1. Instrucciones con ilustración: «Apoyá el teléfono acostado (horizontal) a la altura del pecho, por ejemplo en una mesa con libros. Que la persona se siente a 2 o 3 pasos, de frente.» Si el dispositivo es tablet o compu: «Si tienen tablet o compu, mejor: se ve más grande.»
2. Silueta guía sobre el video (como `PositionCoach.path` para `seated`).
3. Verificación en vivo con el port de `PositionCoach.assess(pose, profile: .seated)`, usando el mismo orden de chequeos y los mismos umbrales del Swift (sin persona, muy cerca, muy lejos, correrse a la izquierda o derecha, cuerpo parcial, falta espacio arriba de la cabeza). Para Simón dice hacen falta también **rodillas y muñecas** visibles (hay movimientos de rodilla y de manos arriba de la cabeza).
4. Luz: estimá la luminancia media del video cada 500 ms (canvas reducido de 32x18). Si es baja: «Hace falta un poco más de luz. Prendé una lámpara o abrí la cortina.»
5. Ropa: un consejo fijo, no se detecta: «Mejor con ropa que deje ver codos y rodillas.»
6. Los mensajes son para quien acompaña, en texto grande, y se pueden leer en voz con `leerEnVoz` (botón «Escuchar»). Ejemplos: «Corré la silla un poquito a tu derecha», «Necesito ver las rodillas», «Un paso más atrás».
7. Cuando todo está bien durante 1,5 s seguidos: «¡Listo! Ya te veo bien.» y se habilita «Empezar a jugar». También hay «Empezar igual» después de 20 s, por si el chequeo es demasiado estricto (y se registra en telemetría).

Pedí `navigator.wakeLock.request("screen")` al empezar la preparación y liberalo al salir (con `try/catch`; en Capacitor, si no existe, seguí sin él).

### 5.5 Seguimiento durante el juego

- En cada cuadro calculá si las articulaciones que necesita el movimiento actual (`move.joints` más hombros y nariz) tienen visibilidad ≥ 0,45.
- Si no, durante más de 1 s en la fase `orden`: pasá a `pausaSeguimiento`. El reloj se congela, el progreso de sostener se mantiene y aparece en la franja lateral o inferior, en texto: «No te veo bien, esperame un momento.» Clara no habla.
- Cuando vuelve a verse bien durante 0,5 s, la ronda sigue donde estaba.
- Si la pausa dura más de 15 s: ofrecé «Volver a colocar» (vuelve a Preparar sin perder la ronda) y «Seguir sin cámara».
- La pausa nunca termina la ronda ni cuenta como fallo.

### 5.6 Pantalla del juego

Distribución (igual que `ACTIVIDADES_PATRON_SIMON.md` sección 5):

```
Horizontal                                   Vertical
┌──────────┬──────────────────┬──────────┐   ┌──────────────────────────┐
│ Ruleta   │                  │ Ronda    │   │ Ronda 3 de 8     Parar   │
│          │     persona      │ 3 de 8   │   │                          │
│ Orden    │   (sin tapar)    │          │   │         persona          │
│          │                  │ Parar    │   │                          │
└──────────┴──────────────────┴──────────┘   │ Ruleta │ Orden            │
  columnas de 22 % del ancho                 └──────────────────────────┘
                                               franja de 20 % del alto
```

- **Video espejado** a pantalla completa (`object-fit: cover`), con un `<canvas>` encima del mismo tamaño para las marcas. Ojo con el recorte de `cover`: convertí las coordenadas normalizadas del video a coordenadas del canvas teniendo en cuenta el recorte.
- **Tarjeta de la orden:** «Simón dice:» en serif verde profundo y la consigna en sans bold, de 32 px o más (se lee a 2 o 3 m). Las trampas usan la misma tarjeta sin «Simón dice:». No se delatan.
- **Sin barra de tiempo.** Debajo de la consigna, solo el progreso de sostener (se llena en verde serenidad cuando la persona sostiene el movimiento). Es una ayuda para entender «sostené», no un puntaje.
- **Ruleta:** segmentos con ícono propio (SVG, no SF Symbols) y letra D o I para el lado. Desacelera con curva cúbica y hace un clic suave por segmento. Con `prefers-reduced-motion`: sin giro, aparece directamente el segmento elegido.
- **Marcas sobre el cuerpo** (port de `JointMarks`): anillo pulsante sobre la articulación durante 2,4 s, siguiendo al cuerpo. Verde serenidad = la parte que trabajó bien o la que falta sumar. Mostaza = la parte que hay que ajustar. Sin cruces. Con `prefers-reduced-motion`, sin pulso.
- **Progreso neutro:** «Ronda 3 de 8». Sin aciertos, puntos ni rachas.
- **Botones siempre a mano**, de 56 px o más: «Parar» (detiene todo y va al cierre), «Pasar a la siguiente» (solo en la fase `orden`) y «Escuchar otra vez» (repite la consigna; el reloj se congela mientras habla).
- **Pista escrita:** cuando Clara da una pista, aparece también en la tarjeta (verde si anima, mostaza si corrige), en una región `aria-live="polite"`.
- **Cierre:** ahora sí al centro. Ilustración de la escena final, la frase de Clara y nada de resumen de desempeño. Luego el registro de `RegistroJuegoContexto`, si corresponde.
- **Paleta:** solo los tokens existentes (verde serenidad, verde profundo, mostaza, papel y tinta). Nada de celeste ni rojo. La mostaza es fondo o acento, no color de texto.
- **Escena visual:** el marco de la ruleta y la tarjeta usan el lenguaje gráfico de «Un día en el pueblo» (`pueblo/Ornamento.tsx`, rótulo de madera, rosetón). Proponé un nombre de lugar del pueblo para la actividad (por ejemplo «El redondel de la plaza») como decisión D5; mientras tanto el título es «Simón dice».

### 5.7 Modo sin cámara

Para quien no quiere cámara, niega el permiso o tiene un dispositivo lento.

- Mismo flujo de rondas y la misma voz de Clara, sin detección.
- La tarjeta muestra la orden. Después de que Clara termina, aparece el botón grande «Listo, siguiente».
- En las trampas, la tarjeta dice debajo, en texto chico, después de 3 s: «¿Simón lo dijo? Si no lo dijo, quedarse quieto era lo correcto.» Sin evaluar.
- Sin marcas, sin pistas por detección y sin reloj.
- Cierre y registro iguales.

### 5.8 Voz de Clara

**Reproductor (`claraAudio.ts`):**

- Web Audio API: al tocar «Empezar a jugar» creá o reanudá un `AudioContext` (desbloquea el audio en iOS y Android) y decodificá los audios que necesita el nivel elegido con `decodeAudioData`. Mostrá «Preparando a Clara…» mientras cargan.
- Cada `say(clave)` devuelve una ficha numerada. Una frase nueva corta la anterior. `onended` avisa con la ficha; el juego ignora fichas viejas (igual que `voice(_:)` en Swift).
- Respaldo: si falta un audio o falla la decodificación, usá `leerEnVoz(texto, alTerminar, { soloDispositivo: true })` de `src/lib/voz.ts`. Así ningún texto del paciente va a un servicio externo y no hay costo.
- Respaldo del juego: si el aviso de fin nunca llega, a los 10 s el reloj arranca igual (como en Swift).
- Llamá a `detenerVoz()` y cortá el audio de Clara al parar, al salir y al pasar la app a segundo plano.

**Earcons (`sonidos.ts`)**, generados con osciladores, sin archivos: `spin` (clic corto y suave), `rep` (dos notas ascendentes) y `win` (solo en el cierre). Volumen bajo. **No hay `oops`.**

## 6. Frases de Clara para En Casa

### 6.1 Fuente única

`src/lib/movimiento/simon/frases.json`: un objeto `{ "clave": "texto" }`. Lo importan el juego y el script de audio. Las claves y los textos que se reutilizan tienen que coincidir **exactamente** con `ClaraLines.all` del Swift.

### 6.2 Qué se copia del Swift

Copiá a `frases.json`, con el mismo texto: `intro`, `intro-short`, `level-1`, `level-2`, `level-3`, `rest`, `last`, `ok-1` a `ok-6`, `fixed`, `avoided-1` a `avoided-3`, `caught-1` a `caught-3`, `fix-right`, `fix-left`, `wrong`, `almost`, todas las `oops-*`, todas las `hint-*`, todas las `simon-*`, todas las `trap-*` y `end-great`.

No copies: `streak-*`, `fast-*`, `levelup-2`, `levelup-3`, `timeout-1`, `timeout-2`, `end-record`, `end-ok`.

### 6.3 Audios existentes

Copiá de `../integramente_vision_framework/IntegraMente/Resources/ClaraSimon/` a `public/movimiento/clara/simon/` solo los mp3 de las claves de 6.2, más un `manifest.json` propio con el texto de cada clave (el mismo formato que el `manifest.json` del repo iOS). Un script de prueba verifica que cada clave de `frases.json` tenga su mp3 o esté marcada como pendiente.

### 6.4 Frases nuevas

| Clave | Texto | Uso |
|---|---|---|
| `next-1` | «Vamos con otra. ¡Esta sale!» | Reemplaza `timeout-*` |
| `next-2` | «Tranquilo, seguimos con otra.» | Reemplaza `timeout-*` |
| `nocam-ready` | «Cuando lo hagás, tocá Listo.» | Modo sin cámara, primera ronda |
| `end-nocam` | «¡Terminamos! Gracias por jugar conmigo.» | Cierre sin cámara |

Revisión del equipo antes de generar (decisión D3): el tono de `caught-*` («¡Te agarré!») en casa y si `level-1` («Tranquilo, sin apuro») debe tener una variante neutra en género.

### 6.5 Script de generación

`scripts/clara/generar_clara_movimiento.py`, a partir de `../integramente_vision_framework/scripts/generate_clara_simon.py`, generalizado:

- Argumentos: `--frases src/lib/movimiento/simon/frases.json --salida public/movimiento/clara/simon`.
- Mismos ajustes de voz: voz de Clara (`ELEVENLABS_VOICE_ID`), modelo `eleven_multilingual_v2`, stability 0,45, similarity 0,8, style 0,3, speed 0,97.
- Genera solo lo nuevo o lo que cambió de texto (compara con `manifest.json`).
- Lee `ELEVENLABS_API_KEY` y `ELEVENLABS_VOICE_ID` del entorno; nunca los escribe en el repo.
- No lo corras vos: dejalo listo y decile a Rodolfo qué claves faltan. Él lo corre con su clave.

## 7. Datos y privacidad

### 7.1 Qué se guarda (y qué no)

- **Nunca:** video, fotogramas, imágenes, puntos clave, resultados por ronda, aciertos, tiempos de reacción.
- **Registro de la actividad:** el de siempre, Sí / En parte / No, más «¿Cómo le resultó?», con `RegistroJuegoContexto`.
- **Telemetría técnica** (para validar el POC, no es desempeño). Revisá cómo `SesionGuiada.tsx` guarda `progreso.uso` en `plan_tasks` y seguí ese mismo camino. Agregá en `progreso.uso` (además de `terminada` y lo que ya use el patrón):

```json
{
  "movimiento": {
    "camara": "si | no | denegada | lenta",
    "modelo": "full | lite | null",
    "fpsMedio": 22,
    "preparacionSeg": 74,
    "empezoIgual": false,
    "seguimientoValido": 0.91,
    "pausasSeguimiento": 2,
    "rondasJugadas": 8,
    "rondasPasadas": 1,
    "paradaAntes": false,
    "plataforma": "web | ios | android",
    "dispositivo": "telefono | tablet | escritorio"
  }
}
```

`seguimientoValido` es la fracción de cuadros de las fases `orden` con las articulaciones requeridas visibles. `rondasJugadas` y `rondasPasadas` dicen cuánto se usó la actividad, no cómo salió.

- Si guardar en `progreso` exige cambiar una función o una política de Supabase, hacelo en una migración aparte y explicalo en el commit.
- En el tablero de **Administración → Uso** (`metricas_uso`) no hace falta cambiar nada en el POC; la Fase 2 suma un panel de movimiento.

### 7.2 Capa de depuración (solo equipo)

`Depuracion.tsx`, visible solo para los roles `profesional`, `equipo` o administración (usá `useEsAdmin` y el rol del perfil), activable con `?depurar=pose`:

- Esqueleto dibujado con la visibilidad de cada punto, fps, modelo, `aspect`, luminancia.
- Movimiento actual, `detect` en vivo de todos los movimientos de la ruleta, `diagnose`, progreso de sostener, reloj interno.
- Bitácora en memoria de cada ronda (`{ ronda, nivel, esSimon, move, resultado, did, reaccion }`, igual que `SimonRoundInfo`) con un botón «Descargar JSON» y un campo para anotar, por ronda, lo que vio la persona observadora (`observado`). Nada de esto sube al servidor. Sirve para la validación P3.

### 7.3 Privacidad y legal

- El aviso de cámara (5.2) es obligatorio la primera vez y accesible después desde un ícono de información en la pantalla de preparación.
- Agregá una entrada en `docs/legal/registro-tratamientos.md` (y revisá `docs/legal/ia.md`): procesamiento de imagen en el dispositivo para reconocer posturas, sin almacenamiento ni transmisión, y solo telemetría técnica sin datos de imagen.
- No hace falta un consentimiento nuevo en el POC porque no se guarda ni se transmite nada de la imagen. Si la decisión D4 cambia eso, se agrega un tipo nuevo en `src/lib/consentimientos.ts` y se sube `VERSION_LEGAL`.

## 8. Biblioteca, asignación y apps nativas

### 8.1 Migración del recurso

Una migración nueva que inserta el recurso siguiendo `20261116030000_juego_las_senas.sql` y `20261127010000_recursos_ger_11_30.sql`:

- `codigo`: el siguiente `GER-` libre (verificá; hoy el último parece `GER-045`).
- `titulo`: «Simón dice»; `modulo`: `gerontogimnasia`; `tipo`: `actividad`.
- `detalle`: «Un juego con Clara y la cámara: hacé el movimiento solo si Simón lo dice.»
- `duracion`: «De 5 a 10 minutos.»; `frecuencia`: «De 2 a 3 veces por semana.»
- `materiales`: «Una silla firme, sin ruedas. Un teléfono, tablet o compu con cámara. Un lugar con buena luz.»
- `actividad`, `pasos`, `ayuda`, `para_cerrar`, `ten_en_cuenta`: redactalos en voseo, sin afirmaciones de salud, con la regla «siempre sentado» y «si algo duele, pará».
- `permite_doble_tarea`: `true`; `requiere_plan_individual`: `true`; `niveles_motores` y `niveles_cognitivos`: proponé valores y marcalos como pendientes de revisión.
- `extras`: `{"modo": "movimiento", "tipo": "simon-dice", "version": 1, "nivel": "suave", "rondas": 8, "trampas": true, "correccionDeLado": true, "requiereConsultorio": true}`.
- `estado_clinico`: `en_revision`. Lo aprueba el equipo, no el código.
- Fila en `media_resources_interno` con `objetivo`, `areas_trabajo`, `fuente` («Port de Simón dice de IntegraMovimiento, validado en consultorio») y `pendientes` (las decisiones abiertas de la sección 11).

### 8.2 Biblioteca y vista previa

- La clínica puede abrir el recurso en la Biblioteca y jugarlo como vista previa (sin registro), con la capa de depuración disponible.
- La tarjeta muestra la portada propia y una etiqueta «Con cámara».

### 8.3 Asignación: primero consultorio, después casa

Regla clínica de IntegraMente: una actividad de gerontogimnasia se prueba primero en el consultorio con el profesional y solo después se habilita para casa. En el POC se implementa así:

- Buscá el flujo donde el equipo agrega un recurso a la semana de una persona (`SelectorRecurso.tsx`, `TaskEditorModal.tsx`, `PlanificadorTab.tsx`, `DesdePlantilla.tsx`).
- Si el recurso tiene `extras.requiereConsultorio`, antes de agregarlo pedí una confirmación con una casilla obligatoria: «Confirmo que esta persona ya hizo Simón dice en el consultorio con el equipo y que es segura para hacerla sentada en casa.»
- Si existe un registro de auditoría reutilizable (`audit_log`), dejá constancia de quién confirmó y cuándo. Si no, no inventes una tabla en el POC: la Fase 2 crea la prescripción como dato.
- Las plantillas y la IA del planificador **no** pueden agregar este recurso automáticamente. Revisá `validarCambiosIA` y las reglas de recursos (`reglasRecursos.ts`) para excluirlo de las sugerencias automáticas.
- La familia nunca puede agregarse esta actividad por su cuenta.

### 8.4 Apps nativas (Capacitor)

- iOS: agregá `NSCameraUsageDescription` en `ios/App/App/Info.plist`: «La cámara se usa durante los juegos de movimiento para reconocer tus posturas. No se graba nada y la imagen no sale del teléfono.»
- Android: agregá `<uses-permission android:name="android.permission.CAMERA" />` y `<uses-feature android:name="android.hardware.camera" android:required="false" />` en `AndroidManifest.xml`. Verificá que el WebView de Capacitor pida el permiso en tiempo de ejecución cuando la página llama a `getUserMedia`. Si no lo hace solo, pedilo antes con un plugin o con el `WebChromeClient` del bridge.
- Probá `getUserMedia` en el WKWebView de iOS (requiere iOS 14.3 o superior) y en el WebView de Android.
- Verificá que los `.wasm`, los `.task` y los mp3 queden dentro del bundle nativo después de `npm run app:sync` y que el tipo MIME del `.wasm` sea correcto en Vercel (`vercel.json`) y en el servidor local de Capacitor.

## 9. Orden de implementación (un commit por paso)

1. **Capa de pose y página de depuración.** `pose/*` + `Depuracion.tsx` accesible desde la Biblioteca con `?depurar=pose`. Pruebas: mapeo de landmarks, espejado, `distance` con aspecto, `shoulderWidth`, One Euro.
2. **Movimientos y detector.** `movimientos.ts`, `detector.ts`, `metricas.ts`. Pruebas con poses sintéticas (sección 10.1).
3. **Máquina de estados.** `juego.ts` + `reglas.ts` con reloj falso y azar fijo. Pruebas de flujo (sección 10.1).
4. **Clara.** `frases.json`, copia de audios, `claraAudio.ts`, `sonidos.ts`, script de generación. Prueba de que no falta ningún audio (o que está en la lista de pendientes).
5. **Escenario y preparación.** `ActividadMovimiento.tsx`, `Preparar.tsx`, `EscenarioSimon.tsx`, `SinCamara.tsx`, portada.
6. **Integración.** `ExtrasMovimiento`, rama en `MaterialDeApoyo`, editor, migración del recurso, confirmación de consultorio, exclusión de la IA y las plantillas.
7. **Nativo.** Permisos de iOS y Android, assets en el bundle, pruebas en dispositivo.
8. **Telemetría y legal.** `progreso.uso.movimiento`, `docs/legal`.

Después de cada paso, `npm run lint`, `npm test` y `npm run build` sin errores.

## 10. Pruebas y validación

### 10.1 Pruebas automáticas (`tsx --test`)

- Un ayudante `poseDe({ ... })` que arma un `PoseFrame` sintético sentado en reposo y permite mover articulaciones en anchos de hombro.
- **Detector:** para cada uno de los 23 movimientos, una pose que lo cumple y una que no. Para cada movimiento con lado, que el espejo **no** lo cumpla. Casos de `diagnose`: rodilla en vez de brazo, brazo bien y rodilla equivocada, falta la rodilla, palmas en el regazo, corazón sin codos abiertos, inclinación corta, mano al hombro del mismo lado.
- **Contención:** «dos brazos arriba» con «brazo derecho arriba» pedido cuenta como acierto, nunca como error.
- **Juego:** nada se evalúa mientras Clara habla; el reloj arranca 0,2 s después; las dos primeras rondas nunca son trampa; nunca dos trampas seguidas; nunca el mismo movimiento dos veces seguidas; reposo antes de la orden; corrección de lado una sola vez en suave; ayuda silenciosa tras 2 fallos; una ficha de voz vieja no arranca el reloj; `pausaSeguimiento` congela el reloj y nunca produce `timeout`; `pasar` y `terminar` funcionan en cualquier fase; ninguna frase de las excluidas en 6.2 se pide jamás.
- **Paridad con Swift:** si podés, exportá desde el repo iOS (con un test de Xcode o un script) 20 a 30 poses reales con el resultado de `detect` y `diagnose`, y usalas como fixtures. Si no es posible en este paso, dejalo anotado para la Fase 2.

### 10.2 Matriz de pruebas manuales

| Dispositivo | Orientación | Condición |
|---|---|---|
| Android de gama media (2021 o 2022) | Horizontal y vertical | Luz de día y lámpara |
| iPhone con iOS 17 o superior | Horizontal y vertical | Luz de día y lámpara |
| Tablet (Android o iPad) | Horizontal | Luz de día |
| Laptop con webcam (Chrome y Safari) | Horizontal | Luz de día y de noche |
| App Capacitor iOS y Android | Horizontal | Permiso concedido, negado y revocado |

En cada una: persona sentada a 2 y a 3 m, ropa ajustada y ropa holgada, silla con y sin brazos, rodillas dentro y fuera de cuadro, una segunda persona que pasa por detrás.

### 10.3 Validación del POC (para pasar a la Fase 2)

Piloto con 5 a 10 personas que ya hicieron Simón dice en el consultorio, elegidas por el equipo, durante 2 semanas. Antes, 5 sesiones observadas por alguien del equipo con la capa de depuración para anotar lo observado ronda por ronda.

| Pregunta | Métrica | Meta para seguir |
|---|---|---|
| P1 | fps medio en el Android de gama media de prueba | ≥ 15 con `lite` |
| P2 | `preparacionSeg` mediano en casa | ≤ 120 s |
| P3 | Rondas donde el resultado de la app coincide con lo observado | ≥ 90 % |
| P3 | `seguimientoValido` mediano | ≥ 0,85 |
| P4 | Sesiones con `camara = "si"` entre las que empezaron | ≥ 70 % |
| P5 | Sesiones con registro de la familia entre las asignadas | ≥ 60 % |
| Seguridad | Caídas o molestias reportadas por la familia | 0 |

Si una meta no se cumple, primero se ajustan umbrales en `reglas.ts` con los JSON de depuración; si aun así no se cumple, se decide con el equipo antes de la Fase 2.

## 11. Decisiones abiertas (Rodolfo y el equipo)

| # | Decisión | Valor por defecto si nadie decide |
|---|---|---|
| D1 | Simón dice necesita una ventana de respuesta, y eso choca con la regla 2.3 (sin tiempo). ¿Se acepta la excepción con reloj interno, sin barra visible y tiempos más largos? | Sí, con los tiempos de 5.3 |
| D2 | Rondas por sesión en casa | 8 (configurable de 6 a 12) |
| D3 | Revisión de frases: `caught-*` («¡Te agarré!») en casa y variantes neutras en género de `level-1` y `next-2` | Se usan como están hasta la revisión |
| D4 | ¿Hace falta un consentimiento específico de cámara aunque no se guarde nada? | No en el POC; aviso obligatorio la primera vez |
| D5 | Nombre de lugar del pueblo para la actividad | «Simón dice» sin lugar |
| D6 | ¿El modo sin cámara se ofrece también como recurso aparte, sin requisito de consultorio? | No; es una opción dentro del mismo recurso |

## 12. Criterios de aceptación del POC

- [ ] El recurso aparece en la Biblioteca como «Simón dice», con portada propia, etiqueta «Con cámara» y estado `en_revision`.
- [ ] Solo el equipo puede asignarlo, con la confirmación de consultorio; ni la IA ni las plantillas lo agregan solas.
- [ ] La familia lo abre desde Hoy, ve el aviso de cámara la primera vez, pasa por seguridad y preparación, y juega.
- [ ] La detección usa MediaPipe en el dispositivo, con archivos servidos por la propia app; ningún fotograma sale del dispositivo (verificado en la pestaña de red).
- [ ] Los 23 movimientos, las ruletas, las pistas y las correcciones se comportan como en iOS (pruebas automáticas en verde).
- [ ] No hay puntos, rachas, récords, niveles alcanzados, barra de tiempo, sonidos de error, rojo ni cruces.
- [ ] Perder el seguimiento congela el reloj y nunca cuenta como fallo.
- [ ] «Parar», «Pasar a la siguiente» y «Escuchar otra vez» siempre funcionan; «Parar» apaga voz, cámara y juego al instante.
- [ ] Clara habla con los audios pregrabados; si falta uno, se usa la voz del dispositivo sin enviar texto a servicios externos.
- [ ] El modo sin cámara funciona completo, con cierre y registro.
- [ ] El cierre no muestra desempeño y el registro Sí / En parte / No no viene precargado.
- [ ] Funciona en Chrome Android, Safari iOS, Chrome y Safari de escritorio y en las apps Capacitor de iOS y Android.
- [ ] `progreso.uso.movimiento` se guarda con la telemetría técnica y nada más.
- [ ] La capa de depuración solo la ve el equipo y exporta el JSON de validación sin subir nada.
- [ ] Respeta `prefers-reduced-motion`, foco visible, áreas táctiles de 56 px y contraste 4.5:1.
- [ ] `npm run lint`, `npm test` y `npm run build` pasan.

## Fuentes de la investigación que respaldan las decisiones

- Cuota de sistemas operativos móviles en Costa Rica (StatCounter, 2026): https://gs.statcounter.com/os-market-share/mobile/costa-rica
- Guía de Apple sobre detección de pose (tamaño mínimo de la persona en la imagen, ropa holgada): https://developer.apple.com/documentation/vision/detecting-human-body-poses-in-images
- Comparación de MediaPipe, OpenPose y HRNet en miembro inferior (fiabilidad y tasa de detección): https://pmc.ncbi.nlm.nih.gov/articles/PMC13611076/
- Advertencia sobre generalizar BlazePose a personas mayores: https://pmc.ncbi.nlm.nih.gov/articles/PMC13730411
- Barreras de personas mayores con apps de ejercicio por cámara (colocar el teléfono, incomodidad con la cámara): https://arxiv.org/html/2510.24638v1
- Exergames y caídas en personas de 60 años o más (metaanálisis, JMIR Aging 2026): https://aging.jmir.org/2026/1/e89807
- Entrenamiento de doble tarea cognitivo-motora en personas mayores (metaanálisis 2025): https://pubmed.ncbi.nlm.nih.gov/40410069/
- Ley 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales: https://cij.poder-judicial.go.cr/index.php/component/phocadownload/category/5-proteccion-de-datos?download=21%3Aley-8968-proteccin-de-la-persona-frente-al-tratamiento-de-sus-datos-personales
