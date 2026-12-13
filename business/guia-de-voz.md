# Guía de voz: a quién le habla la app

Una sola forma de trato en pantallas, correos, avisos, WhatsApp y textos generados por IA. Complementa la sección 1 de `REGLAS_DEL_PROYECTO.md` (voseo, sin género asumido, sin rayas largas).

## La regla (decisión D1)

| Quién lee | Cómo se le habla | Cómo se habla de la persona del plan |
|---|---|---|
| La propia persona («Estoy respondiendo para mí», cuenta de participante) | Vos, en singular: «Creá», «Podés», «¿Qué te resulta fácil?» | No aplica: nunca su nombre en tercera persona, nunca «tu familiar». |
| Un familiar o cuidador | Vos, en singular: «Elegí», «Podés» | Tercera persona, por su nombre: «Rosa disfruta la música». |
| Familiar y persona juntos, durante una actividad | «Ustedes» solo ahí: «Pueden pausarlo», «¿Cómo les fue?» | — |

Nunca «tú» ni «usted». Nunca «él o ella», «bienvenido/a» ni otra forma con género: se reescribe la frase («la persona», «en su vida»).

## Cómo se decide en el código

- **Cuestionario:** `voiceGroup`, `participanteEsRespondente` y `nombreConTratamiento` (`src/lib/respondentVoice.ts`); la voz propia de cada pregunta está en `src/lib/vozPropia.ts`.
- **Después del cuestionario:** `useParaMi()` (`src/lib/useParaMi.ts`). La cuenta de participante siempre es «para mí». En una cuenta de familia manda la respuesta guardada a «¿quién está completando esta información?», y antes del cuestionario lo que eligió al registrarse.
- **Sesiones guiadas:** se escriben para hacerse juntos («Mírenlo juntos»). `guionEnSingular` (`src/lib/sesiones/singular.ts`) las pasa a vos cuando las hace una sola persona.
- **Textos de IA:** el prompt de `generate-summary` lleva la regla, y `respetaVoz` (`src/lib/finalSummary.ts`) descarta el resumen que no la cumple; queda el de plantillas.

## Ejemplos

| En vez de | Escribí |
|---|---|
| «Ya conocemos un poco mejor a Kathe. Ahora te haremos preguntas sobre su salud.» (la persona responde por sí misma) | «Ahora te vamos a preguntar por tu salud.» |
| «Nos encantó conocerte… Actualmente muestra disposición… significativas para vos.» | «Nos encantó conocerte… Tenés disposición… significativas para vos.» |
| «¿Cómo querés que te acompañemos? … La decisión es de ustedes.» | «¿Cómo querés que te acompañemos? … La decisión es tuya.» |
| «Hoy acompañás a Kathe» (Kathe usa su propia cuenta) | Sin la etiqueta: el plan es suyo. |
| «¿Cómo le resultó?» y «¿Qué tan fácil les resultó?» en la misma app | Una sola pregunta, en la forma que toca según quién lee. |

## Antes de publicar un texto nuevo

1. ¿Quién lo lee? Elegí la fila de la tabla.
2. ¿Aparece «tú», «usted», «él o ella» o un adjetivo con género? Reescribilo.
3. Si depende de quién lee, usá los helpers de arriba; no copies dos textos a mano en cada pantalla.
