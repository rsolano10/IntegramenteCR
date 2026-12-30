# Actividades en casa: tres partes y tres momentos

Documento de implementación para Claude Code. Dice qué quedó hecho el 15 de diciembre de 2026, cuál es el modelo, y cómo migrar las 140 actividades que faltan, por tandas, sin volver a decidir nada de lo que ya está decidido.

Léelo entero antes de tocar un guion. Complementa `SESION_GUIADA.md` (el vocabulario de escenas original) y `REGLAS_DEL_PROYECTO.md` (las reglas de siempre: voseo, sin género asumido, sin puntajes ni rachas, paleta oficial, toques de 56 px, Clara intocable).

## 1. Por qué

Rodolfo revisó las actividades como una familia en casa (15 de diciembre de 2026). Lo que le gusta: que sean interactivas, las tres partes bien marcadas y que la voz guíe sin tocar el teléfono. Lo que no: parecían un PDF cortado en tarjetas. Hallazgos del análisis de los 143 guiones:

- 100 secuencias de pantallas distintas; el botón principal cambiaba de nombre (Siguiente, Hecho, Ya lo vimos, Terminar acá).
- De 6 pantallas promedio, 4,7 eran leer y tocar; 27 actividades sin ninguna interacción, 64 con una sola.
- Nada avisaba qué parte era en el teléfono y cuál no; pedía tocar la pantalla justo cuando hay que mirar a la persona.
- En una misma actividad el texto le hablaba a tres personas distintas.

La respuesta es un modelo único: **toda actividad tiene tres partes, y cada pantalla dice dónde está el teléfono**.

## 2. El modelo

### Las tres partes (cuándo)

| Parte | Lema | Qué pasa | Quién la ve |
|---|---|---|---|
| 1 · Antes | Preparar | Cuándo parar, qué tener a mano, dónde va el teléfono, cómo se hace (video y pasos). | La familia sola, antes de llamar a la persona. |
| 2 · Durante | Hacer | El ejercicio, la conversación, el juego. | Los dos. |
| 3 · Después | Cerrar | Cómo les fue, con un toque; algo para guardar si lo hay. | La familia (o la persona, en su cuenta). |

Se calculan solas a partir de las escenas (`src/lib/sesiones/partes.ts`, `partesDe`): «antes» es la tanda inicial de `seguridad | preparar | antes | cuidados | video | pasos | grupo`; «después» la tanda final de `repaso | recuerdo | sentir | cierre`; «durante» lo del medio. Si no queda nada en el medio (el video es la actividad), la última de preparación pasa a ser «durante». Las pruebas en `partes.test.ts` exigen que todo guion tenga «durante» y termine en «después».

Entre «antes» y «durante» la sesión inserta sola el **umbral** (`conUmbral`): la pantalla «Ahora sí: llamá a tu familiar», con el momento del teléfono, qué viene y la invitación. Solo aparece si hubo algo antes.

### Los tres momentos (dónde está el teléfono)

| Momento | Etiqueta | Para qué |
|---|---|---|
| `vos` | Solo vos | Lo que la familia lee y prepara antes de llamar a la persona. |
| `mesa` | Teléfono en la mesa | El teléfono apoyado, guiando en voz alta; tocar es opcional. La pantalla no se apaga. |
| `pantalla` | Juntos en la pantalla | Lo interactivo, con el teléfono entre los dos o en manos de la persona. |

Cada escena lleva `momento`. Cuando falta, la fila de arriba muestra solo la parte (así se ven hoy las 140 antiguas).

### Lo que ya es uniforme en las 143 (no hay que hacerlo por guion)

- Barra de tres tramos arriba (`BarraPartes`); el de la parte actual se llena.
- Fila «1 Antes · Solo vos» arriba de cada pantalla (`FilaParte`) y fondo con el tinte de la parte.
- Umbral automático.
- Mapa de las tres partes en el tablero, la portada y el umbral (`MapaPartes` con `mapaDe`): usa lo escrito en `guion.mapa` y completa el resto con un resumen de las escenas.
- Portada con la pregunta de invitación (`guion.invitacion`), si la hay.
- Las pantallas de preparación seguidas van juntas (`agruparEscenas`), y el botón del grupo dice «Siguiente» cuando alguna parte tiene `momento`.

## 3. Vocabulario nuevo

Además de las escenas de `SESION_GUIADA.md`:

| Escena | Parte | Momento | Qué hace |
|---|---|---|---|
| `antes` | antes | vos | Qué tener (sin casillas) y dónde apoyar el teléfono (`telefono`). Reemplaza a `preparar` en el formato nuevo. |
| `manosLibres` | durante | mesa | Línea de tiempo con `fases` por repetición (`texto`, `segundos`, `icono`), `veces`, `lados`, `series`, `descansoEntre`. La voz cuenta («Uno. Estirá la rodilla.»); hay Pausa, «Más lento» (×1,5) y Voz. Sin voz, suena una campanita. Botón «Prefiero contar yo, tocando la pantalla» cae en `repeticiones`. |
| `cartas` | durante | pantalla | Mazo boca abajo; la persona elige y la carta se da vuelta. `preguntas` (con `{carta}`), `siNo` (qué hacer si no responde), `final` opcional tapado («Ver el final»), `minimo`. Lo que salió se guarda en `respuestas[clave]`. |
| `musica` | durante | mesa | La app pone la música (`lib/musica.ts`, WebAudio, sin archivos), dice cada `parte` (`titulo`, `texto`, `icono`, `segundos`) y al final hace el juego del alto `altos` veces con pausas al azar. |
| `recuerdo` | despues | pantalla | Lo que salió en las `cartas` (`desde`) y una nota opcional, en `respuestas[clave]`. |
| `descanso` con `momento: "mesa"` | durante | mesa | Al terminar la cuenta sigue solo (no pide tocar). |
| `umbral` | durante | — | Solo en tiempo de ejecución; nunca se escribe en un guion. |

Las líneas de tiempo están en `src/lib/sesiones/manosLibres.ts` (`lineaManosLibres`, `lineaMusica`, con pruebas). La pantalla encendida: `src/lib/useMantenerPantalla.ts`. Las frases de voz se bajan antes con `precargarVoz` (`lib/voz.ts`).

Campos nuevos del guion: `invitacion` (una pregunta que invita) y `mapa` (`{ antes, durante, despues }`, cada uno con `momento` y `texto`).

## 4. Los cinco formatos

Cada guion migrado tiene que caer en uno. El esqueleto es siempre Antes → Durante → Después; lo que cambia es el tipo de escena del medio.

| Formato | Familias | Antes | Durante | Después |
|---|---|---|---|---|
| **Moverse** | GER, MOV | `seguridad` + `antes` (vos) · `video` + `pasos` (pantalla) | `manosLibres` (mesa) o `tiempo`/`colores`/`orientacion`/`objetos`/`reaccion` con `momento` | `descanso` (mesa) · `cierre` con `dato` |
| **Conversar** | COG (reminiscencia), REM | `antes` (vos): qué preguntar, con el teléfono entre los dos | `cartas` (pantalla); si hace falta elegir un tema primero, `elegir` + `cartas` con `segun` | `recuerdo` · `cierre` |
| **Jugar en pantalla** | COG-037..056 (juegos del pueblo) | `antes` (vos): dónde sentarse, quién sostiene el teléfono | `juego` (pantalla) | `cierre` |
| **Cocina y misión** | PRE | `antes` (vos): ingredientes y cuidados que aplican | `pasos` de cocina en una sola pantalla (vos) · `mision` (pantalla) | `cierre` con `dato` |
| **Sentidos y música** | MUS, SEN | `antes` (vos): qué tener (aromas, música) | `musica` (mesa) o `ritmo` (pantalla) o `cartas` de aromas/sonidos (pantalla) | `cierre` |

BIE (bienvenida, 6 guiones): formato Conversar sin cartas; mapa escrito a mano y `momento: "vos"` en todo.

## 5. Reglas de escritura para los guiones migrados

1. **Una voz por lugar.** El texto en pantalla le habla a la familia, de vos. La voz que suena en la mesa le habla a la persona («Estirá la rodilla»). En la cuenta «para mí» o de participante, `guionEnSingular` ya lo resuelve: no escribir dos versiones.
2. **Verbo primero en cada pantalla.** «Estirá la rodilla», no «La rodilla».
3. **Nada en papel que después se haga en la app.** Si se ordena en pantalla, no decir «pasen a tarjetas».
4. **Invitar con la pregunta.** `invitacion` es una pregunta que la familia le puede hacer a la persona tal cual («¿Nos movemos un rato con música?»). Sin describir la ficha.
5. **El mapa a mano.** Escribir `mapa` con las tres entradas: el resumen automático es grueso. Máximo 18 palabras por entrada (lo prueba `partes.test.ts`).
6. **`antes` sin casillas.** Solo lo necesario, en frases cortas, y `telefono` dice dónde apoyarlo o quién lo sostiene.
7. **Qué hacer si no responde, a la vista.** En `cartas`, `siNo`; en `decir`, `otras`. Nunca solo en «Ayuda».
8. **Presupuesto de palabras** (lo prueba `sesiones.test.ts`): frase ≤ 16, título ≤ 7, nota ≤ 22.
9. **Sin género asumido ni plurales forzados.** «Sin moverse, como estatuas», no «Quietos».
10. **Todo guion con texto cambiado pasa a `revisado: false`** y se lista en el resumen de la tanda para la revisión clínica. Los textos validados del manual no se reescriben: se acortan o se reparten, y cuando un texto es nuevo se dice.
11. **Juegos del pueblo (`juego`):** no tocar su lógica (`components/actividades/pueblo`, `interactivas/Marco`); solo envolverlos con `antes` y el mapa.
12. **Clara:** `lib/claraActividad.ts` ya describe las escenas nuevas; si se agrega un tipo de escena, agregar su `case` y nada más.

## 6. Plan por tandas

Una tanda = un commit en `main` + Play + TestFlight + bump de `android/app/build.gradle` en su propio commit. Nunca `supabase db push`. Antes del commit: `npx tsc -b`, `npx oxlint src` (5 avisos conocidos, ninguno nuevo), `npm test`, `npm run build`, `A11Y_PASS="$(<pw.sh>)" npm run a11y` (sin infracciones). `git fetch && git log HEAD..origin/main` antes de hacer push.

### Tanda 0 · Herramientas (medio día)

- Agregar `scripts/sesiones/recorrer.mjs`: entra con la cuenta de familia (contraseña por variable de entorno, nunca en archivos), inyecta cada recurso en la tarea del plan interceptando `/rest/v1/plan_tasks`, bloquea escrituras (`route.fulfill 204` en todo lo que no sea GET), avanza con el botón principal, resuelve `elegir`/`lista`/`ordenar`/`cartas` tocando opciones, usa `page.clock` para `manosLibres` y `musica`, y guarda captura y texto de cada pantalla en una carpeta. Hoy esto vive en el scratchpad (`proto/proto.mjs`, `act/ver.mjs`) y se pierde.
- Un informe por tanda: lista de guiones, pantallas por guion, cuáles cambiaron de texto.

### Tanda 1 · Moverse: GER-002..031 y MOV-001..008 (37 guiones)

- `gerontogimnasia.ts`: la fábrica `ejercicio()` pasa a producir el formato nuevo (hoy solo GER-001 está escrito a mano; convertir la fábrica y borrar el caso suelto). `preparar` → `antes` con `telefono`; `repeticiones` → `manosLibres` con `fases` por consigna (2 o 3 fases de 3 s); `tiempo` conserva su escena pero con `momento: "mesa"` y voz al empezar y al terminar cada intento (agregar eso a `Tiempo` si falta); `descanso` con `momento: "mesa"`.
- `gerontogimnasia2.ts` (GER-011..030): las escenas `reto`, `colores`, `orientacion`, `objetos`, `reaccion` ya son interactivas; darles `momento: "pantalla"` y envolver con `antes` + mapa. La doble tarea (`_reto`) no cambia.
- GER-031 (Simón dice, cámara) queda como está; solo mapa e invitación.
- MOV: igual que GER; los que son una caminata o un video entero, formato Moverse con `video` en «durante» (ver `partesDe`).

### Tanda 2 · Conversar: COG-001..036 (sin juegos) y REM-001..010 (≈ 46 guiones)

- Cada secuencia `decir, decir, decir` pasa a un `cartas` con esas preguntas como cartas; `elegir` que cambia el tema se mantiene y las cartas dependen de él (`segun`, igual que `lista`): agregar `segun` a `cartas` si hace falta.
- `lista` + `ordenar` (COG-003, COG-005…) siguen en pantalla, con `momento: "pantalla"`; el `repaso` queda en «después».
- Cerrar siempre con `recuerdo` cuando hubo cartas.

### Tanda 3 · Sentidos y música: MUS-001..008 y SEN-001..008 (16 guiones)

- Música con pulso → `musica` (ajustar `lib/musica.ts` si se necesita otro tempo: hoy 96 por minuto, sol mayor).
- Ritmos para imitar → `ritmo` con `momento: "pantalla"`.
- Aromas, texturas, sonidos → `cartas` (la carta dice qué ofrecer y qué preguntar).

### Tanda 4 · Cocina y misión: PRE-001..049 (40 guiones)

- `preparar` → `antes` con los ingredientes; `cuidados` filtrados por perfil siguen igual (`cuidadosQueAplican`).
- Las consignas de cocina (`consigna` seguidas) en una sola pantalla `pasos` con `momento: "vos"`: se cocina con las manos ocupadas, no se toca.
- `mision` con `momento: "pantalla"` y la nota de que se marca cualquier día de la semana al principio, no al final.

### Tanda 5 · Juegos y bienvenida: COG-037..056 y BIE-001..006 (26 guiones)

- Juegos: `antes` (quién sostiene el teléfono, dónde sentarse) + mapa + invitación. Nada más.
- BIE: reescribir como un recorrido con `momento: "vos"`, sin umbral (no hay persona que llamar: el mapa tiene las tres partes igual).

### Tanda 6 · Después y seguimiento

Depende de decisiones de Rodolfo (sección 8). Candidatos: nota de voz en el cierre en vez de escribir; álbum de la familia con lo guardado en `recuerdo`; aviso a mitad de semana para las misiones; que el equipo vea `recuerdo` en el historial clínico.

## 6 bis. Estado (15 de diciembre de 2026)

Tandas 0 a 5 hechas. En vez de reescribir cada archivo de guiones, la migración es una función que se aplica al registrar: `lib/sesiones/aCasa.ts` (`LISTA_GUIONES = GUIONES_ORIGINALES.map(aCasa)`). Los guiones originales no cambian; GER-001, COG-004 y MUS-004 (escritos a mano) se respetan y solo reciben su invitación.

Qué hace `aCasa`, en orden:

1. Movimiento: `repeticiones`/`tiempo` → `manosLibres` donde hay fases escritas a mano (tabla `MANOS_LIBRES`: GER-002, 003, 005, 006, 008, 009, 012, 013, 016, 019, 022, 023, 028, 029 y MOV-005). El resto conserva `tiempo`/`repeticiones`, con `momento` y voz al empezar y terminar (`Tiempo` ya habla).
2. Dos o más `decir` seguidos → `cartas` (la pista va como «Si no responde», las otras frases como «Otra forma de preguntarlo»). Dos o más `consigna` seguidas → `pasos` («Paso a paso» en cocina).
3. «Antes»: lo fijo (seguridad, cuidados, preparar) al principio y una escena `antes` con lo que hay que tener a mano y dónde va el teléfono. BIE no tiene «antes».
4. `recuerdo` antes del cierre cuando hubo cartas (COG, REM, MUS, SEN) y no hay repaso.
5. `parte` y `momento` en cada escena; mapa e invitación por guion (`lib/sesiones/invitaciones.ts`).
6. Juegos (`juego.ts`): `antes` + juego + cierre, con mapa e invitación.

Diferencias con el plan:

- No se agregó `segun` a `cartas`: los mazos que dependen de un `elegir` usan `{plantilla}` en el texto, igual que antes.
- PRE: el `antes` no lista ingredientes cuando el guion no tiene `preparar`; queda un consejo general. Los ingredientes siguen en «Paso a paso».
- En «durante», «Así se hace» cierra con «Listo», no con «Empezar».

Textos nuevos que escribió Claude y necesitan revisión clínica: las 162 invitaciones (`invitaciones.ts`), las líneas de «El teléfono» y los consejos de `antes` por familia (`TELEFONO`, `CONSEJO` en `aCasa.ts`), los textos del mapa por familia (`mapaDeFamilia`) y las fases de `MANOS_LIBRES`.

Para revisar en pantalla: `scripts/sesiones/recorrer.mjs` (ver el encabezado del archivo).

## 6 ter. Tanda 6 y revisión (16 de diciembre de 2026)

Decisiones de Rodolfo: la voz no se pregenera; el umbral y los textos usan el nombre de la persona; al cierre, escrito y nota de voz; álbum de la familia.

- **Nombres de las partes:** Alistarse · Manos a la obra · Cómo nos fue (`NOMBRE_PARTE`). Ya no hay lema aparte.
- **«Así va a ser»:** sale del tablero de la actividad y es siempre la primera pantalla de la sesión (`Portada`), también al entrar desde el tablero.
- **Nombre:** `DatosSesion.nombre` (de `useMyPatient`); `conNombre` cambia «tu familiar» por el primer nombre en todo el guion y el mapa. A la persona (participante) no se la nombra.
- **Álbum:** tabla `recuerdos` y bucket privado `recuerdos` (`<patient_id>/<archivo>`), solo para cuentas vinculadas (`vinculado_a`, `vinculado_a_ruta`); el equipo no lo ve. La escena `recuerdo` guarda texto y/o nota de voz (`Grabadora.tsx`, hasta 3 minutos) al tocar «Guardar y seguir». Página `/app/album`, enlazada desde Mi semana cuando hay algo guardado. Si se repite la actividad del plan, el recuerdo nuevo reemplaza al anterior.
- **Pendiente legal:** las notas de voz son datos personales sensibles (Ley 8968): revisar si el consentimiento actual las cubre. Al eliminar datos se borra el álbum: lo que guardó esa cuenta, y todo el de la persona si no queda otra cuenta activa de la familia; los audios sin recuerdo se quitan del bucket cada hora (derechos-datos).
- **Revisión de textos:** unos 160 textos reescritos para que sean directos (sin «step», «series», «disfagia», «estímulos»; cierres concretos en vez de frases poéticas; mapa y teléfono más claros). Necesitan la misma revisión clínica que el resto.

## 7. Cómo probar cada tanda

1. Correr `scripts/sesiones/recorrer.mjs` sobre la tanda y mirar las capturas: ninguna pantalla con solo una frase y un botón; ningún «Siguiente» que no cambie nada; el umbral aparece una vez.
2. En un teléfono: GER con el teléfono apoyado (que no se apague, que se escuche a dos metros); `musica` con el volumen del teléfono; `cartas` en manos de la persona.
3. Pruebas unitarias: todas las nuevas escenas con sus líneas de tiempo; el mapa de cada guion ≤ 18 palabras por entrada.
4. Clara: `npm test` cubre `describirEscena`; no hay nada que configurar en ElevenLabs.

## 8. Decisiones pendientes de Rodolfo

- **Voz en la mesa:** hoy la voz natural (ElevenLabs) se genera la primera vez por frase y queda guardada; con 37 guiones de movimiento son unas 500 frases cortas. Alternativa: pregenerarlas con el script de voces (pendiente desde noviembre por costo). Sin conexión se usa la voz del teléfono.
- **Nombre de la persona:** el umbral dice «llamá a tu familiar»; con el nombre sería más cálido (`DatosSesion` no lo tiene hoy).
- **Revisión clínica:** GER-001, COG-004 y MUS-004 están en `revisado: false`; cada tanda suma los suyos. Las expresiones y refranes nuevos de COG-004 los eligió Claude.
- **Seguimiento (tanda 6):** nota de voz, álbum, aviso de misión.

## 9. Qué no hacer

- No reintroducir casillas obligatorias en «antes», ni «Ver los pasos» donde ya hay mapa.
- No pedir tocar la pantalla en una escena con `momento: "mesa"`.
- No agregar pantallas de una frase: si una consigna no cabe en `pasos`, `cartas` o `manosLibres`, revisar el formato.
- No cambiar `agruparEscenas` ni `partesDe` para un caso suelto: arreglar el guion.
- No tocar la lógica de Clara, ni los juegos del pueblo, ni la cámara de GER-031.
- No usar `supabase db push`, ni subir una tanda sin Play y TestFlight.

## 10. Dónde está todo

| Pieza | Archivo |
|---|---|
| Partes: cálculo, umbral, avance, mapa | `src/lib/sesiones/partes.ts` (+ `partes.test.ts`) |
| Colores y nombres de partes y momentos | `src/lib/sesiones/estilosPartes.ts` |
| Barra, fila, mapa | `src/components/sesion/Partes.tsx` |
| Dibujos de los momentos | `src/components/sesion/Momentos.tsx` |
| Escenas nuevas | `src/components/sesion/EscenasCasa.tsx` |
| Umbral y portada | `src/components/sesion/Escenas.tsx` |
| Marco de la sesión | `src/components/sesion/SesionGuiada.tsx` |
| Líneas de tiempo (manos libres, música) | `src/lib/sesiones/manosLibres.ts` (+ pruebas) |
| Música | `src/lib/musica.ts` |
| Pantalla encendida | `src/lib/useMantenerPantalla.ts` |
| Tablero de la actividad (mapa e invitación) | `src/components/actividad/PanelActividad.tsx` |
| Guiones ya migrados | GER-001 en `guiones/gerontogimnasia.ts`; COG-004 y MUS-004 en `guiones/vivencias.ts` |
| Commits de referencia | `3f5f33d` (escenas nuevas y los 3 prototipos), `33e157a` (tres partes en todas) |

## 6 quater. Evaluación como familia (2026-12-16)

Recorrido de 14 actividades (todos los módulos) y análisis de las 143 con sesión guiada. Cambios:

- **A tener a mano:** 46 actividades sin escena de preparar toman su lista de la ficha (`src/lib/sesiones/aMano.ts`), en la vista previa y al alistarse. Nutrición sigue sin lista (la ficha no trae materiales).
- **Antes de llamar, todo es «solo vos»:** el video y «Así se hace» de los ejercicios se miran a solas («Miralo vos primero», «Después se lo vas diciendo, paso a paso»).
- **Ejercicio:** primero los cuidados propios y qué tener; después «Cuándo parar». Las señales con dibujos se ven la primera vez (y cada 30 días); las demás, en una línea con los dibujos a un toque. El texto clínico completo, solo a pedido. GER-009: «Vos al lado todo el tiempo».
- **Nutrición:** todo lo que se elige pasa a Alistarse; la misión de la semana va en «Cómo nos fue»; el cierre es «solo vos»; sin frase de invitación cuando se cocina a solas.
- **Sin registro** (no es el día, o es práctica): el mapa no promete «marcan cómo salió» (`sinRegistro`).
- **Álbum:** «Para el álbum» en toda reminiscencia y en las de conversar con cartas aunque tengan repaso (25 actividades, antes 16).
- **Pendiente (clínica):** los planes publicados el 14 de diciembre tienen 49 actividades (7 por día) en 7 cuentas; confirmar si son de prueba. Revisar con la clínica el orden nuevo de «Cuándo parar» y los textos de A_MANO.

## Ejercicios con video (2026-12-30)

Los ejercicios de gerontogimnasia con video van en tres pantallas:

1. **Alistarse**, una sola pantalla (`prepararEnUna`): el video con «Ver el movimiento», los pasos dibujados, lo que hay que tener a mano y cuándo parar.
2. **Manos a la obra**: el video acompaña cada repetición, siempre sin sonido; la voz es la de la app. La barra dice la indicación y la cuenta («2 de 5», «14 s»).
3. **Cómo nos fue**, igual que en las demás.

- `src/lib/sesiones/clips.ts` tiene los segundos de cada movimiento (`CLIPS`). Si se cambia un video hay que volver a marcarlos; si la clínica sube otro archivo, la app muestra ese video entero, como antes.
- El texto grabado en el video se difumina (`dosRenglones` si ocupa dos). Los videos nuevos conviene grabarlos sin texto y con los pies a la vista.
- `aviso` dice en qué se diferencia el video de cómo se hace en casa (pesas, balón).
- `SIN_VIDEO`: el video muestra algo que la ficha pide no hacer, y van los dibujos (GER-004, 005, 007, 009, 012, 025 y 028). Falta la revisión del equipo clínico.
- GER-010 es informativo: conserva la voz del video.

### GER-036 a GER-055 (videos 31 a 50, 2026-12-30)

- **El video N es GER-(N+5)**: GER-031 a GER-035 son los juegos con cámara.
- No traían guion ni documento clínico. La sesión (`guiones/gerontogimnasia3.ts`) sale de lo que se ve y se dice en cada video; la ficha se genera de ahí con `scripts/recursos/generar_ger_36_55.ts`.
- Entraron «En revisión»: el equipo las puede asignar a mano, pero la app no las sugiere hasta que se aprueben en la Biblioteca (`reglasRecursos.ts` y `actividades_sugeridas`).
- Donde el video usa equipo o ayuda de un terapeuta, la casa va distinto y el `aviso` del clip lo dice: escalón (042), banda y pesas (044), balón (047), conos en el suelo (036 y 048), ojos vendados (038 y 050), pesas de gimnasio (051), puntillas (052) y patear sin apoyo (054).
- GER-036, 043, 045 y 052 se eligen «De pie» o «Sentado», cada una con su pedazo de video (`otra` en `CLIPS`).
- De temporada: GER-052 (cumpleaños) y GER-053 (Navidad).
- Los subtítulos (`ger-0XX.vtt`) se armaron leyendo el texto grabado en el video, sin ElevenLabs.
- Pendiente: aprobación clínica, fuentes, la lista de renos de GER-053 y, después de aprobar, la base de Clara (`scripts/clara/generar-base.ts`).

## Actividades sin video: tres pantallas (2026-12-30)

Las 117 actividades con sesión guiada y sin video van también en tres pantallas. Los guiones no cambian: `enTresPantallas` (`src/lib/sesiones/tresPantallas.ts`) junta sus escenas al mostrarlas.

1. **Alistarse**, una sola pantalla y sin umbral: cuidados, lo que se elige, qué tener a mano, dónde va el teléfono y la frase para invitar. El botón dice «Llamá a Ana y empiecen».
2. **Manos a la obra**: el tema queda arriba (con «Cambiar») y abajo hay una sola cosa grande a la vez (los turnos: una pregunta, una lista, ordenar, un paso). «Terminamos» está siempre: no hace falta completar todo.
   - Preguntas: «Si no responde» y «Preguntar de otra forma», a un toque. El texto que se lee nunca queda a la vista junto con la pregunta.
   - Vida diaria: de a un paso con «Recordarle los pasos» o «Hacerlo juntos»; todos a la vista con «Lo hace sin ayuda». Se cambia con un toque.
   - Nutrición: todos los pasos a la vista.
   - Ritmo y tiempo: la consigna va encima de lo que guía la app.
3. **Cómo nos fue**, una sola pantalla: lo que armaron, el álbum (plegado; se guarda al terminar), la misión y «¿Pudieron hacer la actividad?». «Sí» marca también la vez de hoy; con una sola vez por semana no hay círculo.

Tienen más de tres: COG-004 (dos mazos de cartas), MOV-005 (el ejercicio va entre recordar y preguntar) y MOV-007 (descanso). La bienvenida (BIE) queda como estaba.

**Textos nuevos, por revisar con el equipo:** dónde va el teléfono, el consejo y el mapa de nutrición según el tipo (cocinar, servir, comparar, mesa: `tipoNutricion` en `aCasa.ts`); las dos opciones por tema de COG-012; «Andá a … y luego a …» de MOV-006, con los lugares elegidos; «Qué bonito recordar esto juntos» en REM-002.

**Pendiente:** regenerar la base de Clara; todavía describe las pantallas anteriores.
