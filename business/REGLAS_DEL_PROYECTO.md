# IntegraMente en Casa: reglas del proyecto

Resumen de las reglas con las que se desarrolló la aplicación. Vale para cualquier persona o IA que trabaje en el código, los textos o el contenido.

Cuando un documento de una tarea (por ejemplo `GERONTOGIMNASIA_POC_SIMON_DICE.md`) pide algo distinto, manda ese documento para esa tarea.

Fuentes: `general_rules.md`, `ACTIVIDADES_INTERACTIVAS.md` (sección 2), `REVIEW_FAMILIAR_PARTICIPANTE.md`, `SESION_GUIADA.md`, `GERONTOGIMNASIA_POC_SIMON_DICE.md` y las decisiones de Rodolfo durante el desarrollo.

---

## 1. Tono y textos

1. **Voseo costarricense en toda la app:** pantallas, correos, WhatsApp, avisos, prompts de IA y Clara («tocá», «podés», «contanos»). Nunca «usted» ni «tú».
2. **Tono calmado, directo y no alarmista.** Cálido y adulto, nunca infantil. Cercano, pero no demasiado informal.
3. **Centrado en lo que la persona puede hacer y en los apoyos**, no solo en las dificultades.
4. **Un «No» nunca es un fracaso.** Nadie tiene que justificar un día difícil. Con alguna actividad sin hacer se dice «Listo por hoy», sin reproche.
5. **El error se nombra con suavidad:** «Ups» y lo que correspondía. Nunca «mal», «incorrecto» ni «perdiste».
6. **Sin género asumido.** No se sabe si la persona o su familiar es hombre o mujer.
7. **Sin rayas largas (—)** en textos que ve la familia, ni guiones en la página de inicio.
8. **Sin afirmaciones de salud:** nada de «mejora su memoria», «previene» o «entrena su cerebro». Las instrucciones solo dicen qué hacer.
9. **Sin términos clínicos crudos** frente a la familia («delirios», «alucinaciones», «desinhibición»). Si el diagnóstico puede angustiar, se habla de «plan de salud cerebral» o «actividades para mantenerse activo». No mentir ni confrontar.
10. **Nunca confirmar diagnósticos** ni deducir «DCL» o «demencia» a partir del cuestionario.
11. **El nombre de la persona se usa con naturalidad**, sin repetirlo hasta sonar automático. El trato («don», «doña», «vos») se resuelve con las variables del perfil, no a mano en cada pantalla.
12. **Español de Costa Rica y contenido local:** colones, comidas, lugares y rutinas de acá.

## 2. Lo que nunca ve la familia ni la persona participante

1. **Nunca ven semáforos (verde, amarillo, rojo), rutas («Motor Rojo») ni clasificaciones internas.** Es la regla de oro de `general_rules.md`.
2. **Sin puntajes, porcentajes, aciertos, errores, rachas, estrellas ni niveles alcanzados** en las actividades de casa.
3. **Los resultados de desempeño no se guardan** en casa. Solo se guarda telemetría técnica: cámara, fps, seguimiento.
4. **La página de resultados no clasifica áreas** (no muestra fortalezas ni niveles).
5. **«¿Cómo le resultó?» es una percepción opcional**, no una nota.
6. **Los estados de revisión del equipo nunca usan los colores del semáforo.**

## 3. Cuidado y seguridad en las actividades

1. **El registro (Sí / En parte / No) solo se hace el día asignado.** Nunca otro día. «Probarla ahora» sirve para practicar, sin registrar.
2. **El registro lo hace la persona o su familiar.** La actividad nunca lo llena, lo sugiere ni lo preselecciona.
3. **Sin castigo por error:** sin X roja, sonidos de error, vibración, vidas ni reinicio forzado. Tras 2 intentos se ofrece «Ver una pista».
4. **Sin presión de tiempo en casa:** sin cronómetros ni cuentas regresivas. Las memorizaciones las cierra la persona con un botón.
5. **Sin estímulos que parpadeen.** Se respeta `prefers-reduced-motion`.
6. **«Cuándo parar» siempre está disponible.** Si algo duele, marea o cansa, se para.
7. **Actividades con cámara:**
   - siempre sentado;
   - la imagen no sale del dispositivo;
   - la cámara es opcional;
   - perder el seguimiento nunca es un fallo;
   - «Parar» siempre visible.
8. **Recursos que requieren consultorio** (como Simón dice) solo se asignan para casa después de una sesión marcada «apta para casa», o con una justificación escrita.
9. **Las alertas de riesgo** (caídas, cambios bruscos, extravío) llegan a la clínica. Ideación y maltrato siempre se manejan a mano. El botón SOS siempre está a mano.

## 4. Diseño e interacción

1. **Mínimo de pantallas y de toques.** Recortar contenido es buena práctica, no una regla forzada.
2. **Solo tocar:** nada de arrastrar, doble toque ni mantener presionado. Para mover algo se toca el elemento y después el destino.
3. **Área táctil mínima de 56 × 56 px**, con 12 px de separación.
4. **Paleta oficial:** verde serenidad, verde profundo y mostaza, con los tokens del repo. Sin colores nuevos.
5. **La selección y la confirmación no dependen solo del color:** se agrega borde, ícono o texto.
6. **Acción principal de familia y participante** en `verde-profundo` con texto blanco.
7. **Una cosa se ve igual en todos lados.** Se reutilizan las piezas compartidas: `TarjetaActividad`, `estadoActividad`, `CajaAvance`, `CajaMarca`, `ResourceDetailView`, y para las pantallas de la cuenta y de ajustes, `PaginaAjustes` con sus `Seccion`, `Grupo` y `Fila` (`components/pagina/Ajustes.tsx`).
8. **Las pantallas de la clínica usan el estándar `Caja`** (`Caja.tsx`). Excepción: el contenido de las pestañas de la ficha va debajo de la caja.
9. **Las ventanas mantienen su tamaño** y solo cambia el contenido.
10. **Leer en voz alta viene apagado por defecto.**
11. **Una sola voz a la vez.**
12. **Los avisos van en la campana del encabezado, nunca en las pantallas** (`CampanaAvisos`, `lib/avisosCuenta.ts`, donde está la tabla completa). Fijos, sin ✕, hasta que cambia la situación: la semana gratis (nueva cada día), su último día, el fin de la prueba (se recuerda cada 3 días), cada semana sin evaluar y el programa en pausa; cada uno dice con una nota cuándo se va. Lo informativo se puede quitar con la ✕ y además se va solo al hacerlo: cuenta en revisión, mensaje del equipo (al leerlo en el Resumen), semana nueva lista (al abrir Mi semana) y avisos del teléfono apagados (al activarlos; solo en la app y con el canal «en la app»). El numerito cuenta los no vistos y se apaga al abrir. Orden: lo que vence, lo que pide una acción, lo informativo.

## 5. Comunicación con las familias

1. **WhatsApp es el canal único con la clínica.** No hay chat entre la familia y la clínica dentro de la app; lo que necesita a un profesional abre WhatsApp con el mensaje listo.
2. **Clara** (ElevenLabs) es la ayuda dentro de la app. Siempre dice que es una IA.
3. **Avisos:**
   - Cada actividad se recuerda a su hora, y 15 minutos antes es opcional.
   - El cierre de la tarde dice con suavidad «Si hicieron X, podés anotarla».
   - Si la app tiene los avisos activos, WhatsApp no se duplica.
   - La persona participante recibe avisos por defecto, y la familia puede apagarlos.
4. **El permiso de notificaciones nunca se pide al abrir la app.** Se pide cuando tiene sentido: «Sí, avisame».
5. **Horario de WhatsApp: de 7:00 a 20:00**, con un máximo de mensajes por día.

## 6. Privacidad, datos y ley (Ley 8968)

1. **Consentimientos separados y con prueba:** términos, datos de salud, proveedores y, opcionales, IA, voz y WhatsApp.
2. **Cada uso nuevo de IA o de un tercero necesita:**
   - un tipo de consentimiento, o encajar en uno existente;
   - un control en el servidor;
   - su registro en los documentos legales.
3. **Derechos ARCO por autoservicio:** informe, corrección, permisos y eliminación programada que se puede cancelar.
4. **En la web no se guarda nada del usuario en el navegador**, porque puede ser compartido. En la app sí, y se borra al cerrar sesión.
5. **Nunca se suben al repo ni a notas:** claves, contraseñas, llaves `.p8`, cuentas de servicio ni perfiles de navegador. Si una clave se compartió en un chat, se cambia.
6. **Los documentos legales internos** (`docs/legal/`) quedan solo en local.

## 7. Inteligencia artificial

1. **La IA sugiere y el equipo decide.** Ningún cambio clínico es automático: un cambio de nivel, por ejemplo, se propone y no se aplica solo.
2. **La IA del planificador cambia como máximo el 30 %** de una semana de plantilla, y no puede agregar recursos de consultorio.
3. **La IA siempre tiene una respuesta de respaldo** sin IA, y se guarda en caché por datos para no gastar de más.
4. **La lectura clínica de la IA o de un juego** lleva «Orientativo. No sustituye la valoración profesional.»

## 8. Roles y permisos

1. **Roles:**
   - **familiar y paciente:** sus propias cuentas;
   - **profesional:** la clínica y la coordinación, con el mismo rol a propósito;
   - **equipo:** solo sugiere, nunca edita;
   - **referidor:** profesional externo que refiere personas.
2. **Nadie puede subirse de rol a sí mismo.** Los roles con privilegios solo se asignan desde el servidor.
3. **Cada columna sensible se protege:** permisos por columna, y funciones del servidor para lo que solo puede tocar la clínica.
4. **Publicar una semana sin revisión está permitido.**

## 9. Contenido clínico

1. **No se cambia el contenido clínico de los recursos ni los guiones** sin la clínica. Lo que haya que acomodar se acomoda al mostrarlo.
2. **No se cambian las preguntas del cuestionario** que puntúan sin preguntar antes.
3. **Los textos nuevos que se apartan del texto validado** se marcan como pendientes de revisión clínica.
4. **El nivel sugerido de un juego** sale de lo elegido en la sesión, después de lo último asignado a esa persona y después de su etapa. Nunca cambia solo.
5. **No se inventan cargos ni datos del equipo.** Los nombres y roles los define Rodolfo.
6. **Originalidad:** no se copian nombres, textos, imágenes ni niveles de otros productos.

## 10. Desarrollo y calidad

1. **Antes de cada commit:** `npx tsc -b`, `npx oxlint src`, `npm test` y `npm run build`, todo en verde.
2. **Commits en español,** uno por tanda de trabajo.
3. **La lógica pura va en `src/lib` con pruebas;** la interfaz, en componentes.
4. **Los cambios van a la web y a la app** salvo que se diga lo contrario. No se rompe nunca la web por la app.
5. **Las versiones de dependencias se fijan exactas,** eligiendo versiones con al menos 2 semanas de publicadas.
6. **Se prueba en el navegador** antes de dar algo por terminado. Si algo no se pudo probar (por ejemplo AirPlay o un aviso real en el teléfono), se dice.

## 11. Base de datos

1. **Las migraciones se aplican una por una** con `supabase db query --linked -f archivo`.
2. **Nunca `supabase db push`:** volvería a correr migraciones ya aplicadas.
3. **Toda tabla nueva lleva RLS,** con una prueba de permisos cuando el dato es sensible.

## 12. Publicación

1. **Con los checks en verde, se aplica la migración y se hace push a `main` sin consultar.** Vercel publica la web.
2. **Cada cambio que llega a la app se sube a TestFlight y a Google Play** (pruebas internas), las dos cada vez.
3. **Si el documento de una tarea pide no publicar sin aprobación, se espera el visto bueno de Rodolfo.**
4. **Los cambios de otras IAs (Copilot u otras) no se publican sin revisión.** Antes de cada push o subida se revisa `git log` por commits que no son propios.
5. **Un recurso que depende de código nuevo se activa después de que ese código está publicado.**
