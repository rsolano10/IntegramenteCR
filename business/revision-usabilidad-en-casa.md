# Revisión de hallazgos de usabilidad: IntegraMente en Casa

Fuente: *UX Audit Report, Usability Research Plan and Initial Expert Evaluation* (Katherine Navarro González, diciembre 2026). Evaluación heurística (Nielsen, severidad 0 a 4) hecha sobre el build Android en desarrollo **anterior al 13 de diciembre de 2026**.

## Objetivo

La app cambió desde que se hizo la auditoría. Cada hallazgo puede estar **presente, corregido o parcialmente corregido**. Para cada uno:

1. Verificar en el código y en la app corriendo (`npm run dev`, `localhost:5173`, viewport móvil 390x844) si el problema sigue.
2. Si sigue, corregirlo según el criterio de aceptación.
3. Registrar el resultado en la tabla de estado al final.

No asumir que algo está corregido por no encontrar el texto exacto: el copy puede haber cambiado y el problema seguir (por ejemplo, otro mensaje vacío que aparece antes de cargar).

## Reglas de trabajo

- **Orden:** P1, luego P2, luego P3. Un commit por recomendación (R-xx), mensaje con los IDs que resuelve.
- **Alcance:** solo los roles paciente y familiar/cuidador. No tocar vistas de la clínica salvo que un componente sea compartido; si lo es, verificar que no se rompa.
- **Decisiones de producto:** las marcadas con ⚠️ en la sección "Decisiones pendientes" no se resuelven solas. Implementar la opción por defecto indicada solo si es reversible y dejarla anotada en la tabla de estado; si no, dejar el hallazgo como "Bloqueado" y seguir.
- **Hallazgos no verificables en local** (correo de confirmación, deep links en Android, áreas del sistema en el dispositivo): revisar la configuración y el código, corregir lo que dependa del código y marcar "Requiere prueba en dispositivo".

## Reglas de producto que no se pueden romper

- No se muestran puntajes a la familia.
- El registro de cada actividad (Sí / En parte / No) lo hace la persona o su familiar, **nunca automático**.
- Paleta oficial: verde serenidad, verde profundo y mostaza. Nada de celeste genérico.
- Diseño para personas mayores: objetivos táctiles grandes, tocar en vez de arrastrar, sin castigo por error.
- El chat de ayuda (Clara, ElevenLabs) sigue en POC: no tocar su lógica, solo su contenedor visual si aplica (F-19).

## Lo que funciona y hay que conservar

La auditoría lo marca como positivo. Ninguna corrección debe eliminarlo:

- Progreso visible: "Parte 3 de 10" en el cuestionario y barras segmentadas en actividades.
- Microcopy tranquilizador: "No hay respuestas correctas o incorrectas", "Cada respuesta nos ayuda a elegir mejor", "Pueden pausarlo cuando quieran".
- Registro: reglas de contraseña con checks en vivo, medidor de seguridad y botón mostrar/ocultar.
- Pantalla "Revisá tu correo" con reenviar, pista de spam y correo de contacto.
- Ayuda contextual dentro de actividades, aviso de que Clara es una IA y número de emergencia, opción humana por WhatsApp.
- Campos opcionales rotulados "(opcional)".
- Tipografía grande, una acción principal por pantalla, navegación inferior fija y rotulada (Hoy, Mi semana, Ayuda).

## Decisiones pendientes ⚠️

| # | Decisión | Afecta | Opción por defecto propuesta |
|---|---|---|---|
| D1 | Forma de trato única | F-02, F-07, F-23 | Voseo singular para quien lee (la app ya usa "Creá", "Escribí", "Podés"); tercera persona solo cuando el familiar lee sobre el paciente; "ustedes" solo en actividades hechas juntos. |
| D2 | ¿WhatsApp y edad son obligatorios? | F-08 | WhatsApp obligatorio solo si eligió avisos por WhatsApp; edad obligatoria. |
| D3 | ¿Las actividades extra ("¿Con ganas de más?") cuentan para la semana? | F-25 | No cuentan; se dice al inicio de la actividad y se elimina la pantalla de calificación o se deja una sola. |
| D4 | ¿Dónde se pregunta el rol? | F-01, F-04 | Mantener la pregunta al inicio del cuestionario, guardarla en la cuenta y hacer el correo de confirmación neutro (no depende del rol). |

## Hallazgos por prioridad

Formato de cada hallazgo: severidad (1 cosmético, 2 menor, 3 mayor), dónde ocurre, texto exacto para buscar con `grep`, cómo verificar y criterio de aceptación.

---

### P1: antes de lanzar

#### R-01. El rol del usuario como concepto central (esfuerzo alto)

Resuelve F-01, F-04, F-07, F-14. Hacer primero la infraestructura (rol guardado y accesible) y luego el copy.

**F-01 · Sev 3 · Toda la app (etapas 2 a 7)**
La pregunta "¿quién está completando esta información?" se hace una vez al inicio del cuestionario (opciones: *Estoy respondiendo para mí*, *Soy familiar de la persona*, *Soy su cuidador o cuidadora*, *Soy un profesional*, *Otra persona*), pero la respuesta no se usa después: si el usuario es el paciente, la app lo sigue tratando como cuidador.
- Verificar: ¿dónde se guarda la respuesta? ¿Está en el perfil/cuenta o solo en las respuestas del cuestionario? ¿Algún componente de copy la lee?
- Aceptación: el rol queda persistido en la cuenta, existe un helper/hook (`useRole` o similar) y el copy de onboarding, cuestionario, selección de programa, check-out y Hoy se elige según el rol. Dos variantes completas de texto: "para mí" y "para otra persona".

**F-04 · Sev 2 · Correo de confirmación (etapa 2)**
El correo está escrito como si quien crea la cuenta fuera el cuidador, aunque el rol todavía no se preguntó.
- Verificar: plantilla del correo (Supabase Auth templates o el servicio que lo envíe).
- Aceptación: correo neutro, válido para paciente y para familiar (ver D4).

**F-07 · Sev 3 · Cuestionario, intro de Parte 2 "Salud general" (etapa 2)**
Con "Estoy respondiendo para mí", el texto sigue hablando de un tercero: *"Gracias. Ya conocemos un poco mejor a Kathe. Ahora te haremos algunas preguntas sobre su salud... qué le resulta fácil... importantes para él o ella."*
- Grep: `para él o ella`, `Ya conocemos un poco mejor`, `le resulta fácil`.
- Aceptación: en la ruta "para mí" todas las preguntas e intros van en segunda persona ("¿Qué te resulta fácil?"), nunca "él o ella" ni el nombre propio en tercera persona. Revisar las 10 partes, no solo la 2.

**F-14 · Sev 3 · Selección de programa y check-out (etapas 3 a 5)**
"¿Cómo querés que te acompañemos?" no dice quién decide, y el check-out pregunta si el paciente puede usar la app aunque quien esté usándola sea el paciente.
- Grep: `Cómo querés que te acompañemos`, `La decisión es de ustedes`.
- Aceptación: con rol "para mí", eliminar las preguntas que solo tienen sentido para un cuidador. La pantalla de programa dice explícitamente quién decide (relacionado con R-09).

#### R-02. Guía de voz única (esfuerzo medio)

Resuelve F-02 y parte de F-23. Depende de D1.

**F-02 · Sev 3 · Toda la app (etapas 2 a 7)**
El trato cambia entre tuteo, voseo, "ustedes" y tercera persona dentro de la misma frase o pantalla. Instancias documentadas:

| Pantalla | Texto | Problema |
|---|---|---|
| Cuestionario Parte 2 | *Ya conocemos un poco mejor a Kathe. Ahora te haremos algunas preguntas sobre su salud... para él o ella.* | Tercera persona sobre el perfil del paciente. |
| Resumen del cuestionario | *Nos encantó conocerte un poco más... Actualmente muestra disposición para participar en las actividades que se le proponen... las experiencias que han sido significativas para vos.* | "conocerte", "muestra/se le" y "vos" en el mismo texto. |
| Selección de programa | *¿Cómo querés que te acompañemos? ... La decisión es de ustedes.* | Voseo singular y luego "ustedes". |
| Calificación de actividades | *¿Cómo le resultó?* vs *¿Qué tan fácil les resultó?* | Misma pregunta en dos formas. |

- Verificar: grep amplio de `\btu\b|\btú\b|\bvos\b|ustedes|les |le resultó|su salud` en los archivos de copy, más el texto generado por IA del resumen del cuestionario (revisar el prompt: si el resumen lo genera GPT, la regla de voz tiene que estar en el prompt).
- Aceptación: crear `docs/guia-de-voz.md` (corta, con D1 y ejemplos) y aplicar a todas las cadenas, correos y notificaciones. El resumen generado respeta el rol y la forma de trato.

#### R-03. El enlace de confirmación abre la app instalada (esfuerzo medio)

**F-05 · Sev 3 · Enlace de activación (etapa 2)**
Al confirmar el correo, el flujo sigue en el navegador del cliente de correo en lugar de abrir la app instalada. Una persona con poca habilidad digital puede no volver a la app.
- Verificar: cómo se empaqueta Android (Capacitor: `capacitor.config.*` y `android/`; TWA: `twa-manifest.json`; PWA pura). Revisar el `redirectTo`/`emailRedirectTo` del registro y si existe `/.well-known/assetlinks.json` y el intent filter con `autoVerify`.
- Aceptación: con la app instalada, el enlace abre la app en el punto donde quedó (Android App Links). Sin la app, la página web de confirmación muestra un botón claro **"Abrir la app"** (y enlace a la tienda si aplica). Marcar "Requiere prueba en dispositivo".

#### R-04. Interacción del cuestionario (esfuerzo bajo)

**F-09 · Sev 3 · Preguntas de opción única (etapa 2)**
Al tocar una opción la app avanza sola, saltándose "Continuar". Un toque accidental (temblor, duda) registra una respuesta que alimenta el plan personalizado.
- Verificar: handlers `onChange`/`onClick` de opciones que llamen a `next()`, `goNext` o similar, o `setTimeout` de auto-avance.
- Aceptación: la opción queda resaltada, se puede cambiar, y solo "Continuar" avanza. Igual en todas las preguntas de opción única.

**F-08 · Sev 3 · Pantalla de contacto de WhatsApp y edad (etapa 2)**
Deja continuar sin completar ninguno de los dos campos y no indica si son obligatorios u opcionales. Si eligió avisos por WhatsApp y no dejó número, no los recibirá.
- Aceptación (según D2): los obligatorios deshabilitan "Continuar" con un mensaje en línea que dice qué falta; los opcionales llevan "(opcional)". Validación de formato del número de Costa Rica.

#### R-05. Nunca mostrar estado vacío o error antes de cargar (esfuerzo bajo)

**F-16 · Sev 3 · Pestaña Hoy al volver de una actividad (etapa 6)**
Aparece *"Hoy es tu día libre"* unos segundos y luego cargan las actividades. Una persona con problemas de memoria o atención puede creerlo y dejar el día.
- Grep: `día libre`.

**F-20 · Sev 3 · Al iniciar una actividad (etapa 6)**
Aparece *"No encontramos esa actividad."* con botón "Volver" y luego la actividad carga. El error es falso.
- Grep: `No encontramos esa actividad`.

Para ambos:
- Causa probable: el estado inicial (`[]`, `null`, `undefined`) se interpreta como "vacío" o "no existe" antes de que termine la consulta, o se pierde la caché al volver.
- Aceptación: mientras carga se muestra un placeholder (skeleton en la paleta oficial). El mensaje vacío o de error solo aparece cuando el servidor confirmó que no hay datos. El error ofrece **"Reintentar"** además de "Volver". Buscar el mismo patrón en Mi semana, Ayuda y cualquier vista con estados vacíos, y corregirlo también.

#### R-06. Un solo patrón de salida (esfuerzo medio)

**F-21 · Sev 3 · Actividades extra, salir con la X (etapa 6)**
Una vez iniciada la actividad, la X a veces vuelve a la lista de temas y a veces a la pantalla de descripción de la actividad. No se puede predecir dónde se cae ni si se guarda el progreso.

**F-22 · Sev 2 · Actividades extra, controles de salida (etapa 6)**
Algunas muestran *"Terminar por hoy"* junto a la X (ej. "El almanaque") y otras solo la X. "Terminar por hoy" sugiere terminar el día entero, no salir de una actividad.
- Grep: `Terminar por hoy`.

Para ambos:
- Aceptación: un solo control de salida, siempre con la misma etiqueta, que vuelve a la pantalla de origen. Pide confirmación solo si se perdería progreso. "Terminar por hoy" se elimina de las actividades o se reserva para cerrar la sesión del día. Aplicar a actividades del plan, extras e interactivas (incluido `ClasificarNumeros` y El almanaque).

#### R-07. El resumen semanal siempre disponible (esfuerzo medio)

**F-27 · Sev 3 · Pestaña Mi semana (etapa 7)**
El resumen semanal ("¡Semana redonda!", anillo "5 de 5", días activos, racha, ánimo, "Lo que trabajaron") solo aparece justo después de completar la revisión semanal. Al volver a Mi semana ya no está en ningún lado.
- Aceptación: Mi semana muestra siempre el resumen de la semana actual y un historial de semanas anteriores.

**F-26 · Sev 2 · Resumen semanal (etapa 7)**
Dice *"Ka hizo 5 de 5 actividades. Hicieron casi todo lo del plan."*: "casi todo" contradice 5 de 5.
- Grep: `casi todo`.
- Aceptación: el texto se genera desde los números reales (todas / casi todas / la mitad / algunas, con umbrales definidos en código). Mantener la regla de no mostrar puntajes: conteos de actividades sí, scores no.

---

### P2: siguiente release

#### R-08. Intros duplicadas y pantalla de diagnóstico (esfuerzo medio)

**F-11 · Sev 2 · Intros de las partes del cuestionario (etapa 2)**
En al menos 5 de las 10 partes la intro sale dos veces: una para el cuidador y, tras "Continuar", otra para el paciente.
- Aceptación: una sola intro por parte, con un bloque corto para quien llena el formulario y, solo si hace falta, un paso de "pasale el teléfono a ..." claramente rotulado.

**F-10 · Sev 2 · Intro de Parte 3 "Diagnóstico" (etapa 2)**
Dice *"Si hay un diagnóstico y desde cuándo."* y solo ofrece "Empezar". No dice qué hacer si hay diagnóstico (escribirlo, elegirlo, subir documento) ni si no lo hay.
- Grep: `Si hay un diagnóstico`.
- Aceptación: pregunta directa (Sí / No / No sé) y, si es Sí, aparecen los campos a completar.

#### R-09. Semana gratis y pantallas de programa (esfuerzo bajo)

**F-13 · Sev 2 · Resumen del cuestionario y banner de semana gratis (etapa 3)**
Banner actual: *"Una semana gratis. Empieza cuando nuestro equipo apruebe tu cuenta, así no perdés ningún día. Sin cobros automáticos."* con botón *"Activar mi semana gratis"*. No queda claro qué hace el botón si la semana empieza tras la aprobación, cuándo será la aprobación ni qué hacer mientras.
- Grep: `Activar mi semana gratis`, `apruebe tu cuenta`.
- Aceptación: secuencia explícita (1. Activás, 2. El equipo revisa tu cuenta, 3. Empieza tu semana gratis) con plazo aproximado; cada botón nombrado por su resultado. Revisar coherencia con la tarjeta "Estamos revisando tu cuenta" de Hoy.

F-14 también se cierra aquí (quién decide en la pantalla de programa).

#### R-10. Un solo patrón de calificación (esfuerzo medio)

**F-23 · Sev 2 · Calificación de dificultad**
Dos escalas para lo mismo: *Fácil / Justo / Difícil* (al final de El almanaque) y *Fácil / Más o menos / Difícil* (resto). Preguntas distintas: *¿Cómo le resultó?* y *¿Qué tan fácil les resultó?*. "Justo" es ambiguo.
- Grep: `Justo`, `Cómo le resultó`, `Qué tan fácil les resultó`.

**F-24 · Sev 2 · Final de actividades extra**
Tras calificar y tocar "Siguiente" aparece una segunda calificación del mismo juego.

**F-25 · Sev 2 · Registro en actividades extra**
Unas terminan con calificación y otras no, y ninguna se registra: la pantalla pide calificar y debajo dice *"Esta vez la actividad no se registra."*
- Grep: `no se registra`.

Para los tres:
- Aceptación: un componente de calificación compartido, una pregunta, una escala (*Fácil / Más o menos / Difícil*), una sola pantalla por actividad, presente en todas las extras o en ninguna. Si cuentan o no para la semana (D3) se dice **al inicio** de la actividad, no al final. No tocar el registro manual "Sí, la hicimos / En parte / Hoy no" de las actividades del plan.

#### R-11. Patrones de contenido en actividades (esfuerzo bajo)

**F-17 · Sev 2 · Paso "Lo importante"**
Presenta afirmaciones numeradas como si fueran pasos a seguir.
- Grep: `Lo importante`.
- Aceptación: lista sin números (o renombrar el paso si su contenido son pasos). Si el contenido viene de `extras` o del editor de recursos, corregir el componente que lo renderiza, no cada recurso.

**F-18 · Sev 2 · Gerontogimnasia, "Preparemos el momento"**
El checklist se puede saltar sin marcar nada y la nota *"Si algo no hace falta, igual pueden seguir"* no dice qué es opcional.
- Grep: `Preparemos el momento`, `igual pueden seguir`.
- Aceptación: cada ítem rotulado como necesario u opcional, y la nota reemplazada por una frase que diga la regla.

#### R-12. Áreas del sistema Android y botón de cerrar (esfuerzo bajo)

**F-03 · Sev 2 · Casi todas las pantallas**
El contenido se dibuja bajo la barra de estado y la de navegación de Android: logo, "Atrás", la X y las barras de progreso chocan con la hora, batería y notificaciones. Las pantallas de entrada (iniciar sesión, crear cuenta) ya lo resuelven bien: usarlas como referencia.
- Verificar: `viewport-fit=cover` en `index.html`, uso de `env(safe-area-inset-*)` en headers, footers y navegación inferior; en Capacitor, configuración de `StatusBar` (`overlaysWebView`) y edge-to-edge.
- Aceptación: ningún control ni texto queda bajo las barras del sistema en ninguna pantalla (Hoy, Mi semana, Ayuda, cuestionario, actividades, extras, tutorial). Marcar "Requiere prueba en dispositivo".

**F-19 · Sev 2 · Botón de cerrar de la hoja de Ayuda y del tutorial**
X fina dentro de un círculo `#FCFBF6` sobre `#FFFFFF` (contraste del borde ≈1.04:1): el botón no tiene límite visible.
- Aceptación: círculo relleno o con borde de al menos 3:1 contra la hoja, glifo más grande, área táctil de 48x48 px o más. Usar un solo componente de cierre en todas las hojas.

---

### P3: pulido

#### R-13. Pantallas de entrada (esfuerzo bajo)

**F-06 · Sev 1 · Crear cuenta e Iniciar sesión (etapa 2)**
*(Reconstruido: el informe cuenta este hallazgo y lo cita en R-13, pero omite su fila en las tablas.)* El formulario vacío ya muestra el error *"Escribí tu correo electrónico."* y el campo en rojo antes de que el usuario haga nada.
- Grep: `Escribí tu correo electrónico`.
- Aceptación: la validación aparece solo después de tocar y salir del campo (blur) o al enviar.

**F-15 · Sev 2 · Tutorial paso 5 de 5 "Tu cuenta" (etapa 4)**
Dice *"Arriba a la derecha, en el menú con tu nombre, están tu cuenta, el perfil de tu familiar y los avisos en tu teléfono."*, pero el control muestra solo una inicial en un círculo con un chevron. Es la única entrada a cuenta, perfil, permisos y "Cerrar sesión".
- Grep: `menú con tu nombre`.
- Aceptación: mostrar el primer nombre junto al avatar (preferido, ayuda también después del tutorial) o reescribir el paso para que mencione la inicial. Con rol "para mí", el texto no debe decir "el perfil de tu familiar".

#### R-14. Una sola etiqueta para volver (esfuerzo bajo)

**F-12 · Sev 1 · Toda la app**
"Atrás" en unas pantallas (cuestionario, Mi semana) y "Volver" en otras (selección de programa, error de actividad), con y sin el ícono ‹.
- Grep: `Atrás`, `Volver`.
- Aceptación: una palabra ("Atrás") y el mismo ícono en todas las pantallas, idealmente vía un componente compartido.

---

## Verificación final

1. Recorrer en viewport móvil los escenarios de la auditoría, dos veces: con rol "Estoy respondiendo para mí" y con "Soy familiar de la persona".
   - Crear cuenta y completar el cuestionario.
   - Primer ingreso: tutorial, configurar recordatorios, primera actividad.
   - Hacer una actividad cognitiva y una física, pausar y salir a mitad, registrar el resultado.
   - Abrir una extra, salir con la X, volver a entrar.
   - Revisar Mi semana después de la revisión semanal y otra vez más tarde.
   - Simular red lenta (DevTools, "Slow 3G") en Hoy y al abrir una actividad: no debe aparecer ningún estado vacío o error falso.
2. Confirmar que lo listado en "Lo que funciona" sigue igual.
3. `npm run build` y lint sin errores nuevos.

## Tabla de estado

Estados: **Presente → corregido**, **Ya estaba corregido**, **Parcial**, **Bloqueado (decisión)**, **Requiere prueba en dispositivo**.

| ID | Sev | Rec. | Estado | Archivos tocados | Nota |
|---|---|---|---|---|---|
| F-01 | 3 | R-01 | Presente → corregido | lib/paraMi.ts, lib/useParaMi.ts, OnboardingStep.tsx, FamiliarShell.tsx, AppHeader.tsx, SesionGuiada.tsx, tourSteps.ts | 51a2e47. El rol se guarda en la cuenta (user_metadata.para) y decide la voz (D4). Cubierto con pruebas; el recorrido «para mí» completo no se probó en el navegador: no hay cuenta de prueba y crearla sumaría una cuenta real. |
| F-02 | 3 | R-02 | Presente → corregido | business/guia-de-voz.md, lib/finalSummary.ts, ResumenFinal.tsx, functions/generate-summary | 5db087a. D1. La guía quedó en business/ y no en docs/ (docs/ está en .gitignore). Función generate-summary desplegada. |
| F-03 | 2 | R-12 | Presente → corregido · Requiere prueba en dispositivo | index.css, lib/nativo.ts | 8aea92b. El CSS de zonas seguras valía solo para iPhone; ahora para las dos apps (targetSdk 36 = borde a borde). Falta verlo en un Android 15+. |
| F-04 | 2 | R-01 | Ya estaba corregido | — | El correo de confirmación ya era neutro (plantillas y función auth-email). D4. |
| F-05 | 3 | R-03 | Presente → corregido · Requiere prueba en dispositivo | AndroidManifest.xml, apple-app-site-association, ConfirmarCorreo.tsx, lib/authErrors.ts, App.tsx | d6eddcf. App Links / enlaces universales para /confirmar-correo y «Abrir la app» en Android web. Falta abrir el enlace del correo en el teléfono. |
| F-06 | 1 | R-13 | Presente → corregido | LoginSignupCard.tsx, ConfirmarCorreo.tsx | b444f09. Lo vacío se avisa al enviar; lo mal escrito, al salir del campo; cambiar de pestaña reinicia. |
| F-07 | 3 | R-01 | Presente → corregido | lib/onboardingSchema.ts | 51a2e47. Casi todo ya estaba en fb603c1; faltaba el título de la transición («Queremos conocerte»). |
| F-08 | 3 | R-04 | Presente → corregido | lib/campoObligatorio.ts, OnboardingStep.tsx | a37d32c. D2: edad obligatoria; WhatsApp solo con avisos por WhatsApp, con formato de Costa Rica; «(opcional)» en el resto. |
| F-09 | 3 | R-04 | Presente → corregido | OnboardingStep.tsx | a37d32c. Elegir una opción ya no avanza solo: siempre «Continuar». |
| F-10 | 2 | R-08 | Presente → corregido | lib/categoriasCuestionario.ts, OnboardingStep.tsx | 4d57b9d. La parte abre con la pregunta Sí / No / No lo sé / En proceso; con Sí aparecen los campos. No cambió ninguna pregunta (regla 9.2). |
| F-11 | 2 | R-08 | Ya estaba corregido | — | fb603c1 ya unía las intros en una por parte; verificado recorriendo las 10 partes. |
| F-12 | 1 | R-14 | Presente → corregido | components/ui/Atras.tsx, BotonVolver.tsx, AppHeader.tsx y 9 pantallas | 645b48f. «Atrás» con el mismo ícono; el destino va en la etiqueta accesible. Los botones de las pantallas de alerta (acciones con destino) no cambiaron. |
| F-13 | 2 | R-09 | Presente → corregido | ResumenFinal.tsx | f035166. 1. Pedís, 2. El equipo revisa (un día hábil), 3. Empieza; botón «Pedir mi semana gratis», igual que la tarjeta de Hoy. |
| F-14 | 3 | R-01, R-09 | Presente → corregido | ElegirPrograma.tsx, InvitarContraparte.tsx | 51a2e47 (cerrado con R-09). Dice quién decide; una cuenta «para mí» no ve la invitación que le daría el rol equivocado. |
| F-15 | 2 | R-13 | Presente → corregido | AccountMenu.tsx | b444f09. Primer nombre junto a la inicial también en el celular; con «para mí» el paso dice «tu perfil». |
| F-16 | 3 | R-05 | Presente → corregido | lib/estadoCarga.ts, lib/usePlan.ts, lib/useSession.ts, Hoy, Plan, Actividad (familia y participante) | 280d286. Probado con red lenta: sin «día libre» ni «No encontramos» falsos. |
| F-17 | 2 | R-11 | Presente → corregido | lib/sesiones/index.ts, PanelActividad.tsx | 8cf7e3e. Solo las secuencias van numeradas; «Lo importante», sin números. En el componente, no recurso por recurso. |
| F-18 | 2 | R-11 | Presente → corregido | Escenas.tsx, lib/sesiones/preparar.ts, tipos.ts, contexto.ts | 8cf7e3e. Cada cosa dice Necesario u Opcional y la nota dice la regla; «Siguiente» se habilita con lo necesario marcado. |
| F-19 | 2 | R-12 | Presente → corregido | components/ui/BotonCerrar.tsx, sesion/comun.tsx, Modal.tsx | 8aea92b. 48 × 48 px, borde 3,3:1 contra la hoja, X más gruesa; un solo componente. |
| F-20 | 3 | R-05 | Presente → corregido | components/ui/ErrorDeCarga.tsx, lib/usePlan.ts y pantallas de R-05 | 280d286. Error real con «Reintentar» a los ~15 s; nunca un vacío falso. |
| F-21 | 3 | R-06 | Presente → corregido | StepByStepActivity.tsx, SesionGuiada.tsx, lib/useVolver.ts | a6f1247. La X vuelve a la pantalla desde la que se abrió (o al tablero si se llegó directo); pide confirmar solo si se perdería avance (extras). |
| F-22 | 2 | R-06 | Presente → corregido | interactivas/Marco.tsx, SesionGuiada.tsx, Escenas.tsx | a6f1247. «Terminar por hoy» ya no está en los juegos de la sesión; suelto dice «Terminar el juego». |
| F-23 | 2 | R-10, R-02 | Presente → corregido | components/ui/CalificacionFacil.tsx, nivelSugerido.ts, Marco.tsx, Escenas.tsx | 5a727fc. Una pregunta y una escala: Fácil / Más o menos / Difícil («Justo» ya no existe). |
| F-24 | 2 | R-10 | Presente → corregido | Escenas.tsx, Marco.tsx | 5a727fc. Los juegos califican solo en su cierre. |
| F-25 | 2 | R-10 | Presente → corregido | PanelActividad.tsx, Escenas.tsx, StepByStepActivity.tsx, RegistroCasa.tsx | 5a727fc. D3: las extras no cuentan y no se califican; se dice al empezar, no al final. El registro del plan no cambió. |
| F-26 | 2 | R-07 | Presente → corregido | lib/resumenSemana.ts, Resumen.tsx | bd88d18. Titular desde los conteos con umbrales en código; 5 de 5 no dice «casi». Sin racha de días (regla 2.2). |
| F-27 | 3 | R-07 | Presente → corregido | pages/familiar/Plan.tsx, Resumen.tsx | bd88d18. Mi semana enlaza siempre el resumen de la semana en curso (y el de la pasada mientras se prepara la próxima); historial en «Ver semanas anteriores». |

Al terminar, agregar debajo un resumen de 5 líneas como máximo: cuántos estaban presentes, cuántos se corrigieron, qué quedó bloqueado y qué hay que probar en el teléfono.

**Resumen.** De los 27 hallazgos, 25 seguían presentes y se corrigieron (un commit por recomendación, R-01 a R-14); F-04 y F-11 ya estaban corregidos. Nada quedó bloqueado: se aplicaron las opciones por defecto de D1 a D4, todas reversibles.
En el teléfono falta probar F-03 (zonas del sistema en Android 15+) y F-05 (el enlace de confirmación abre la app). El recorrido completo «para mí» no se probó en el navegador por no haber cuenta de prueba: está cubierto con pruebas unitarias.
Verificación final: familia y participante en 390 × 844, red lenta sin estados falsos, build, lint, pruebas y revisión WCAG A/AA sin infracciones.
