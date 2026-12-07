# Gerontogimnasia con cámara, Fase 2: del POC a un sistema consultorio → casa

Especificación para Claude Code. Repos `integramente_app` (En Casa y plataforma clínica) e `integramente_vision_framework` (IntegraMovimiento, iOS, consultorio). Ambos usan el mismo proyecto de Supabase.

## 0. Cómo usar este documento

1. **No empieces esta fase hasta que el POC esté validado.** Condición: las metas de la sección 10.3 de `business/GERONTOGIMNASIA_POC_SIMON_DICE.md` se cumplieron (o el equipo aceptó por escrito las que no). Si no tenés esa confirmación de Rodolfo, preguntá antes de escribir código.
2. Este documento continúa el del POC. Todas sus reglas siguen vigentes (secciones 2 y 3 del POC) y también las de `business/ACTIVIDADES_INTERACTIVAS.md` sección 2.
3. Antes de empezar, leé cómo quedó implementado el POC (`src/lib/movimiento/`, `src/components/actividades/movimiento/`) y los JSON de validación que Rodolfo te pase. Si este documento contradice el código, gana el código para la estructura y este documento para el comportamiento.
4. La fase tiene bloques (B1 a B9). Cada bloque dice en qué repo va. Los bloques del repo iOS están juntos en la sección 11 para usarlos en una sesión aparte de Claude Code en ese repo.
5. Un cambio por commit, con pruebas. No hagas push sin que Rodolfo lo pida.
6. Las decisiones de la sección 13 son de Rodolfo y del equipo. Si una bloquea, preguntá; si no, usá el valor por defecto.
7. Sin guiones largos en textos de la interfaz ni en comentarios nuevos.

## 1. Qué cubre esta fase

El POC probó que una actividad con cámara funciona en casa. La Fase 2 la convierte en un sistema donde el consultorio y la casa se hablan, siguiendo la regla clínica de IntegraMente: **cada actividad se prueba primero en consultorio con el profesional, que calibra un baseline personal, y solo después el terapeuta la habilita para casa.**

| Bloque | Qué resuelve | Repo | Prioridad |
|---|---|---|---|
| B1 | Motor de actividades declarativo (una definición, varios motores de pose) | `integramente_app` (y luego iOS) | P0 |
| B2 | Vincular pacientes del iPad con los de Supabase y subir las sesiones del consultorio | iOS + `integramente_app` | P0 |
| B3 | Baseline personal del consultorio usado en casa | iOS + `integramente_app` | P0 |
| B4 | Prescripción «apta para casa» como dato (reemplaza la casilla del POC) | `integramente_app` | P0 |
| B5 | Nuevas actividades de movimiento con identidad costarricense | `integramente_app` (y luego iOS) | P1 |
| B6 | Doble tarea cognitivo-motora estructurada | ambos | P1 |
| B7 | Vista de movimiento para el equipo y panel de uso | `integramente_app` | P1 |
| B8 | Sección de movimiento en el resumen para el geriatra | `integramente_app` | P2 |
| B9 | Seguridad, privacidad y regulación | ambos | Transversal |

Fuera de esta fase: modo centro diurno con perfiles múltiples, pruebas funcionales en casa (levantarse de la silla, equilibrio, TUG), postura de pie en casa, reconocimiento de voz que evalúe respuestas.

## 2. Principios que se suman

1. **Una actividad, una definición.** Lo que cambia entre consultorio y casa es la presentación y lo que se guarda, no las reglas del movimiento.
2. **Los umbrales son personales.** Si hay baseline del consultorio, las metas son un porcentaje del rango cómodo de esa persona. Nunca se pide más del 100 % del rango cómodo sin autorización explícita del terapeuta.
3. **El dato clínico vive en el consultorio.** Las métricas (rango, simetría, reacción) se miden en el consultorio, con el profesional y la colocación controlada. En casa, por defecto, solo constancia y telemetría técnica (decisión F2-D1).
4. **La familia nunca ve números.** Ni puntajes, ni métricas, ni niveles alcanzados. Ve su calendario, sus actividades y su registro.
5. **Lectura orientativa, no diagnóstico.** Todo texto clínico generado lleva la leyenda «Orientativo. No sustituye la valoración profesional.»

## 3. B1. Motor de actividades declarativo

**Objetivo.** Que una actividad nueva sea un archivo de definición más su escena, sin tocar el motor. Simón dice pasa a ser la primera definición.

### 3.1 Definición

Un esquema `DefinicionMovimiento` (JSON Schema versionado en `src/lib/movimiento/motor/esquema.json`, con su tipo TypeScript):

```ts
interface DefinicionMovimiento {
  id: string;                    // "simon-dice", "sombrillas"...
  version: string;               // semver
  titulo: string;
  mecanica: "ordenes" | "repeticiones" | "alcance" | "ritmo";
  postura: "sentado" | "de_pie_con_apoyo";
  vista: "frontal" | "lateral" | "oblicua45";
  aptaParaCasa: boolean;         // false = solo consultorio, nunca se prescribe para casa
  estadoClinico: "borrador" | "aprobada";   // solo se ejecutan las aprobadas
  partes: Record<string, ReglaParte>;       // piezas del cuerpo (como SimonDetector.Parts)
  movimientos: Movimiento[];     // combinaciones de partes, con lado, espejo y familia
  niveles: Record<"suave" | "medio" | "retador", ReglasNivel>;
  frases: string;                // ruta al frases.json de la actividad
  metricasConsultorio: string[]; // qué se mide en el consultorio
  articulacionesRequeridas: Joint[];
}
```

- **Partes.** Las primitivas del POC (`up`, `out`, `knee`, `lean`, `touchShoulder`, `touchKnee`, `onHead`, `palmsTogether`, `elbowsWideHigh`, `wristsTogether`) más las nuevas que pidan las actividades de B5: `wristAboveShoulder(margen)`, `crossMidline(lado)`, `kneeExtension(lado)` (tobillo que sube respecto del reposo), `trunkTilt(grados)`. Todas en anchos de hombro y relativas al baseline cuando existe.
- **Movimientos.** Un movimiento es un «Y» de partes, con `lado`, `espejo` y `familia`.
- **Pistas derivadas.** `diagnose` deja de escribirse a mano: para cada movimiento, el motor genera «parte equivocada» (la parte espejada de alguna pieza) y «parte que falta» (alguna pieza cumplida y otra no). Las claves de frase siguen el patrón del POC (`hint-part-*`, `hint-add-*`). Si una pista necesita algo especial, la definición puede declararla a mano.
- **Mecánicas** (cada una con su ejecutor, que reutiliza reloj, voz, reposo, seguimiento y pausas del POC):
  - `ordenes`: ruleta + consigna + trampas opcionales (Simón dice, El yigüirro canta).
  - `repeticiones`: un movimiento repetido con ritmo y alternancia (El desfile de carretas, El trapiche).
  - `alcance`: objetivos dibujados en pantalla que se tocan con la mano (La cosecha de café, Recogiendo mangos).
  - `ritmo`: secuencias que se alargan (La lluvia en el zinc).

### 3.2 Dónde viven las definiciones

Tabla `movimiento_definiciones` en Supabase (`id`, `version`, `definicion jsonb`, `estado_clinico`, `aprobada_por`, `aprobada_en`), con copia empaquetada en la app como respaldo sin red. Así el iPad del consultorio y En Casa usan la misma versión. Las filas solo las escribe la administración; las leen los usuarios autenticados.

### 3.3 Criterios de aceptación

1. Simón dice se reimplementa sobre el motor y pasa **todas** las pruebas del POC sin cambiarlas.
2. Una definición en `borrador` no se puede abrir fuera de la Biblioteca de la clínica.
3. Un modo simulación reproduce secuencias de poses grabadas (los JSON de la capa de depuración) y compara los resultados con lo anotado: es la prueba de regresión de cada cambio de umbrales.
4. Cada sesión registra `definicionId` y `definicionVersion`.

## 4. B2. Pacientes vinculados y sesiones del consultorio en Supabase

**Objetivo.** Que lo que pasa en el iPad del consultorio llegue a la ficha del paciente en la plataforma, sin doble digitación.

### 4.1 Vínculo de pacientes

Hoy IntegraMovimiento guarda los pacientes en SwiftData. Agregá a `Patient` (iOS) un `supabasePatientId` opcional. En el iPad, el profesional inicia sesión (ya existe `AuthService.swift`) y elige el paciente de la lista de `patients` de Supabase. Los pacientes locales existentes se vinculan una vez con un asistente; nada se borra.

### 4.2 Tabla de sesiones

Migración en `integramente_app`:

```sql
create table public.sesiones_movimiento (
  id uuid primary key,                 -- lo genera el dispositivo: subida idempotente
  patient_id uuid not null references public.patients(id),
  lugar text not null check (lugar in ('consultorio', 'casa')),
  motor text not null check (motor in ('vision2d', 'mediapipe')),
  definicion_id text not null,
  definicion_version text not null,
  baseline_id uuid,
  nivel text,
  postura text,
  seguimiento_valido numeric,
  rondas jsonb not null default '[]',   -- SimonRoundInfo por ronda (solo consultorio, salvo decisión F2-D1)
  metricas jsonb not null default '{}', -- por repetición: romPeak, unidad, lado, simetría, reacción, confianza
  eventos_seguridad jsonb not null default '[]',
  creado_por uuid references public.profiles(id),
  inicio timestamptz not null,
  fin timestamptz,
  created_at timestamptz not null default now()
);
```

RLS: insertan los roles del equipo clínico; leen el equipo y la administración; **nunca** la familia ni el participante. Revisá los roles existentes (`app_role` tiene `familiar`, `paciente`, `profesional`, `equipo`, `referidor` y la administración) y la función `es_admin()` para escribir las políticas.

### 4.3 Criterios de aceptación

1. El iPad sube cada sesión al terminar, con cola local y reintentos si no hay red, sin duplicados.
2. Una sesión subida aparece en la ficha del paciente (B7) en menos de un minuto.
3. Si el paciente no está vinculado, la sesión se guarda local y el iPad lo avisa al profesional.

## 5. B3. Baseline personal del consultorio usado en casa

**Objetivo.** Que en casa las metas sean las de esa persona, calibradas en el consultorio.

### 5.1 Tabla

```sql
create table public.movimiento_baselines (
  id uuid primary key,
  patient_id uuid not null references public.patients(id),
  version int not null,                 -- nunca se borra una anterior: se ve la tendencia
  motor text not null,                  -- 'vision2d' en el consultorio
  postura text not null,
  valores jsonb not null,               -- reposo, knee_lift der/izq, inclinación cómoda der/izq,
                                        -- abducción cómoda der/izq, alcance (ReachEnvelope), ancho de hombros
  distancia_camara_m numeric,
  dispositivo text,
  creado_por uuid references public.profiles(id),
  ajustes_manuales jsonb not null default '[]', -- quién cambió qué valor y cuándo
  created_at timestamptz not null default now(),
  unique (patient_id, version)
);
```

El iPad lo escribe al terminar `CalibrationWizard` (ver sección 11). El profesional puede ajustar cualquier valor a mano y queda registrado.

### 5.2 Conversión entre motores

Vision y MediaPipe no ubican las articulaciones exactamente en el mismo lugar. Antes de usar un baseline del iPad en casa:

1. **Estudio de equivalencia en el consultorio:** con 10 personas, grabá a la vez con el iPad (Vision) y con una laptop o tablet (MediaPipe) en la misma posición, y exportá las métricas de ambos para los movimientos de las actividades aprobadas.
2. Calculá un factor por métrica (por ejemplo, elevación de rodilla en anchos de hombro: MediaPipe / Vision) y guardalo en una tabla `movimiento_factores_motor` (`metrica`, `factor`, `n`, `fecha`).
3. En casa, meta = valor del baseline × factor × porcentaje del nivel. Con el piso prudente del Swift (rodilla: mínimo 0,08 anchos de hombro; meta 55 % del máximo calibrado).
4. Sin baseline, se usan los valores fijos del POC.

### 5.3 Criterios de aceptación

1. En casa, `SimonDetector.kneeGoal` (y sus equivalentes en el motor) usa el baseline vigente del paciente convertido a MediaPipe.
2. Ninguna meta supera el 100 % del rango cómodo sin un campo `autorizaSobreRango` firmado por un terapeuta.
3. La familia no ve el baseline ni sabe que existe; solo nota que la actividad es «a su medida».

## 6. B4. Prescripción «apta para casa»

**Objetivo.** Convertir la casilla de confirmación del POC en un dato con permisos y auditoría.

### 6.1 Tabla

```sql
create table public.prescripciones_movimiento (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id),
  resource_id uuid not null references public.media_resources(id),
  definicion_version text not null,
  baseline_id uuid references public.movimiento_baselines(id),
  postura text not null default 'sentado' check (postura = 'sentado'), -- en esta fase, solo sentado en casa
  nivel text not null,
  ajustes jsonb not null default '{}',   -- rondas, trampas, etc.
  frecuencia text,
  desde date not null,
  hasta date,
  notas_riesgo text,
  estado text not null default 'activa' check (estado in ('activa', 'suspendida', 'terminada')),
  creada_por uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

- Crean, suspenden y terminan solo los roles clínicos. Coordinación y administración pueden verla, no cambiar su contenido clínico.
- Cada cambio queda en `audit_log`.
- Requisito previo configurable (por defecto: 2 sesiones de esa actividad en el consultorio con `seguimiento_valido ≥ 0,8` y sin eventos de seguridad). Si no se cumple, el formulario lo dice y permite seguir solo con una justificación escrita.
- Una definición con `aptaParaCasa = false` no se puede prescribir.

### 6.2 Integración con la semana

- Al asignar un recurso de movimiento a la semana, el planificador exige una prescripción activa y toma de ella nivel y ajustes. La casilla del POC se elimina.
- Suspender o terminar una prescripción quita las tareas futuras de esa actividad (no las pasadas ni sus registros).
- Al abrir la actividad en casa, se verifica en el servidor que la prescripción siga activa.
- Las sugerencias de IA del planificador pueden **proponer** una prescripción para que el profesional la revise, nunca crearla.

### 6.3 Criterios de aceptación

1. Sin prescripción activa, la actividad no aparece en Hoy ni en el plan de la familia.
2. Un profesional ve en la ficha del paciente las prescripciones de movimiento con su historial.
3. Las pruebas de RLS cubren: la familia no puede leer `notas_riesgo`, nadie fuera del equipo clínico puede crear una prescripción.

## 7. B5. Nuevas actividades de movimiento

### 7.1 Antes de crear nada

En el repo iOS ya existen o están en revisión **Mercado, Siembra, Palmera, Tucanes y Retos** (`Features/Market`, `Sowing`, `PalmTree`, `Toucan`). Hacé un inventario de cada una (mecánica, movimientos, partes, escena) y proponé a Rodolfo, para cada actividad de la tabla de 7.2, si es una actividad nueva o la versión de casa de una existente. No dupliques mecánicas con nombres distintos.

### 7.2 Candidatas (todas sentadas, de frente, detectables con esqueleto 2D a 2 o 3 m)

| Orden | Actividad | Mecánica | Movimiento | Regla (partes) | Componente cognitivo | Casa |
|---|---|---|---|---|---|---|
| 1 | **El yigüirro canta** | ordenes | Levantar el brazo del lado que indica la consigna | `up(lado)` | Go/No-Go auditivo: solo si canta el yigüirro, no el zanate | Sí |
| 2 | **El baile de las sombrillas** | ordenes | Abducción de hombro, uno o los dos brazos | `out(lado)` y ángulo cadera-hombro-muñeca en el plano frontal | Secuencias de colores de sombrilla | Sí |
| 3 | **El vaivén de la hamaca** | repeticiones | Inclinación lateral del tronco | `lean(lado)` respecto del neutro | Contar los vaivenes en voz alta | Sí |
| 4 | **El desfile de carretas** | repeticiones | Marcha en el sitio sentado (rodillas alternadas) | `knee(lado)` alternando, con metrónomo de 60 a 90 por minuto ajustable | «Decí un cantón por cada paso» | Sí |
| 5 | **La lluvia en el zinc** | ritmo | Palmadas en las rodillas, cruzando la línea media | `touchKnee` del mismo lado o del contrario | Patrones que se alargan | Sí |
| 6 | **La cosecha de café** | alcance | Elevar el brazo hacia granos dibujados arriba | `wristAboveShoulder(margen)` relativo al baseline | «Cortá solo los granos rojos» | Sí, si no hay dolor de hombro registrado |
| 7 | **Recogiendo mangos** | alcance | Alcance diagonal cruzado hacia arriba | `crossMidline` por encima del hombro contrario | Contar mangos por color | Sí |
| 8 | **Jalando el mecate del trapiche** | repeticiones | De brazo arriba a la altura del hombro, alternando | `up` → altura del hombro, alternando | Detenerse cuando Clara dice «¡Bomba!» | Sí |
| 9 | **Patear la ola** | repeticiones | Extensión de rodilla sentado | `kneeExtension(lado)` | Ola grande o pequeña según el sonido | Experimental: requiere tobillos visibles |
| 10 | **El bote en Tortuguero** | repeticiones | Transferencia lateral de peso de pie con apoyo | desplazamiento de `root` respecto de los tobillos | Remar al ritmo | **No.** Solo consultorio |

Para cada actividad, igual que en `ACTIVIDADES_FASE_2.md`: escena (sin rostros, lenguaje de «Un día en el pueblo»), mecánica, ajustes de la clínica, niveles, pistas, frases de Clara con `revisado: false`, momento final y metadato interno. Las frases se generan con el script del POC (`scripts/clara/generar_clara_movimiento.py`) cuando el equipo las aprueba. Ninguna afirmación de salud. Ningún personaje infantil ni efecto de «game over»: logros adultos («La carreta llegó a Sarchí»).

### 7.3 Criterios de aceptación por actividad

- Una definición nueva en `movimiento_definiciones`, sin código de motor nuevo (salvo una primitiva de parte declarada en B1).
- Pruebas con poses sintéticas para cada movimiento y su espejo, y una sesión grabada de regresión.
- Recurso nuevo en la Biblioteca (`GER-` siguiente libre), `estado_clinico = 'en_revision'`.
- Probada primero en el consultorio (iOS) antes de habilitar la prescripción para casa.

## 8. B6. Doble tarea cognitivo-motora estructurada

**Objetivo.** Formalizar la doble tarea, que ya es el método de la casa (los videos GER traen «¡Sumale un reto cognitivo!» en la columna `reto_cognitivo`).

- Biblioteca de retos en `src/lib/movimiento/retos/`: fluidez verbal (frutas de la feria, cantones, provincias), conteo regresivo, Go/No-Go auditivo, memoria de secuencia («tocá hombro, rodilla, hombro»). Contenido costarricense con `revisado: false`.
- Una definición puede declarar `retos` compatibles; la clínica elige en la prescripción si van y cuáles.
- **En casa:** Clara propone el reto durante el movimiento. Nada de lo que la persona dice se evalúa ni se graba (regla de En Casa).
- **En el consultorio (iOS):** el terapeuta registra la respuesta con botones (sin reconocimiento de voz) y se calcula el costo de doble tarea por métrica: `(simple - doble) / simple` para cadencia, altura de rodilla o tiempo de reacción. Se guarda en `sesiones_movimiento.metricas`.

## 9. B7. Vista del equipo y panel de uso

### 9.1 Ficha del paciente (solo equipo)

Pestaña «Movimiento» en `pages/profesional/Paciente.tsx`:

- Prescripciones activas e historial (B4).
- Sesiones del consultorio (B2) con un port de `SimonErrorCard` (conteos por tipo de error, confusiones de lado, reacción por tipo de movimiento y nivel, lectura clínica orientativa) y, para las demás actividades, las métricas por repetición con su confianza.
- Tendencias del consultorio: rango por movimiento y lado, simetría, reacción. Cada punto muestra la banda de variabilidad de las últimas 3 sesiones; solo se marca «cambio probable» si sale de esa banda. Sin comparar con normas poblacionales.
- Constancia en casa: sesiones prescritas, registradas (Sí / En parte / No) y con cámara o sin cámara.
- Baselines con su versión y quién los creó.

### 9.2 Administración → Uso

Agregá a `metricas_uso` (o una función hermana) un bloque de movimiento: adopción de cámara, fps y modelo por tipo de dispositivo y plataforma, tiempo de preparación, seguimiento válido, sesiones sin cámara, rondas pasadas. Solo telemetría técnica.

## 10. B8. Resumen para el geriatra

Extendé el resumen médico existente (`20261128000500_resumen_medico_ia.sql`, `pages/familiar/ResumenMedico.tsx`) con una sección de movimiento:

- Del consultorio: actividades trabajadas, tendencia de rango y simetría, reacción y costo de doble tarea si existe.
- De casa: constancia (registros de la familia).
- Lenguaje clínico breve, con la leyenda de orientativo. Sin diagnósticos ni afirmaciones como «riesgo de caídas» o «fragilidad».
- Se incluye solo si el paciente tiene los consentimientos vigentes que ya exige el resumen.

## 11. Tareas en el repo iOS (`integramente_vision_framework`)

Para una sesión aparte de Claude Code en ese repo. Cada una con su commit y sus pruebas.

1. **Vínculo de pacientes** (B2): `supabasePatientId` en `Patient`, selector de paciente desde Supabase, asistente para vincular los existentes.
2. **Subida de sesiones** (B2): al terminar cada actividad, armar el registro de `sesiones_movimiento` (incluye las notas `SimonRoundInfo` y las métricas por repetición), cola local con reintentos e id idempotente.
3. **Baseline a Supabase** (B3): al terminar `CalibrationWizard`, subir `movimiento_baselines` con versión nueva; ajustes manuales con autor.
4. **Estudio de equivalencia** (B3): modo que exporta, por sesión, las métricas de Vision en el mismo formato que la capa de depuración web, para compararlas con MediaPipe.
5. **Motor declarativo en Swift** (B1): intérprete de `DefinicionMovimiento` que lee de `movimiento_definiciones` con respaldo empaquetado; Simón dice migra al motor sin cambiar su comportamiento (las pruebas actuales tienen que seguir en verde).
6. **Fixtures de paridad**: exportar poses reales con los resultados de `detect` y `diagnose` para usarlas como pruebas compartidas con la web.
7. **Doble tarea en el consultorio** (B6): botones de respuesta para el terapeuta y cálculo del costo de doble tarea.

## 12. B9. Seguridad, privacidad y regulación

### 12.1 Seguridad

- En casa, solo `postura = 'sentado'` en esta fase. De pie con apoyo y las pruebas funcionales quedan en el consultorio.
- `eventos_seguridad` en el consultorio: el terapeuta registra molestias, mareo o pérdida de equilibrio. Una sesión con evento bloquea el requisito previo de la prescripción hasta que un profesional lo revise.
- En casa, la familia puede reportar «Hubo una molestia» desde el cierre; eso crea un pedido de ayuda (reutilizá `pedidos_ayuda`) y suspende la prescripción hasta que el equipo la revise. Decisión F2-D3.

### 12.2 Privacidad (Ley 8968)

- Los datos de salud son sensibles: requieren consentimiento expreso, informado y por escrito (físico o electrónico). Si la persona mayor no puede consentir, consiente su representante.
- Revisá con asesoría legal: si la base debe inscribirse ante la PRODHAB y si el alojamiento de Supabase fuera de Costa Rica está cubierto por el consentimiento actual. Actualizá `docs/legal/registro-tratamientos.md` y `docs/legal/retencion.md` con las tablas nuevas.
- Sigue sin grabarse ni transmitirse video. Lo que se sube del consultorio son métricas y puntos derivados, no imágenes.

### 12.3 Regulación

- El reglamento RTCR 505:2022 incluye el software como equipo médico. Mantené IntegraMovimiento y la gerontogimnasia de En Casa posicionados como **ejercicio supervisado y apoyo al profesional**: sin textos de diagnóstico, detección de riesgo ni medición clínica dirigidos a la familia.
- Si algún día se comercializa la medición como diagnóstico, se consulta la clasificación con el Ministerio de Salud antes.

## 13. Decisiones abiertas de esta fase

| # | Decisión | Valor por defecto si nadie decide |
|---|---|---|
| F2-D1 | ¿Se guardan resultados por ronda de las sesiones en casa, visibles solo para el equipo, con un consentimiento nuevo? Choca con la regla de En Casa de no guardar desempeño | No. En casa solo constancia y telemetría técnica |
| F2-D2 | Requisito previo para prescribir: ¿cuántas sesiones del consultorio y con qué calidad? | 2 sesiones, seguimiento válido ≥ 0,8, sin eventos |
| F2-D3 | ¿Un reporte de molestia desde casa suspende la prescripción sola? | Sí, hasta revisión del equipo |
| F2-D4 | ¿Las definiciones se editan en la plataforma (editor visual) o solo por migración? | Solo por migración en esta fase |
| F2-D5 | Orden de las actividades de B5 y cuáles son versiones de casa de Mercado, Siembra, Palmera, Tucanes o Retos | El de la tabla 7.2, después del inventario |
| F2-D6 | ¿El resumen para el geriatra incluye la sección de movimiento por defecto? | Sí, si hay datos y consentimientos vigentes |

## 14. Orden de implementación

```
B1 motor (web) ──► B5 primeras 2 actividades (yigüirro, sombrillas) en web
      │
      └──► iOS: B1 motor Swift, fixtures de paridad
iOS: B2 vínculo + sesiones ──► B3 baseline + estudio de equivalencia ──► B4 prescripción
                                                                         │
                                                         B7 vista del equipo, panel de uso
                                                                         │
                                                         B6 doble tarea ──► B8 resumen geriatra
                                                                         │
                                                         B5 resto de actividades
```

B9 se revisa en cada bloque que agregue una tabla o un dato nuevo.

## 15. Cómo sabemos que la fase funcionó (6 meses)

| Métrica | Meta | Cómo se mide |
|---|---|---|
| Preparación en el consultorio (encuadre + calibración) | < 3 min | Telemetría del iPad |
| Seguimiento válido por sesión | ≥ 85 % | `seguimiento_valido` |
| Pacientes activos con al menos una prescripción de movimiento | ≥ 40 % | `prescripciones_movimiento` |
| Constancia en casa | ≥ 60 % de las sesiones prescritas con registro | Registros Sí / En parte / No |
| Retención de la suscripción familiar a 3 meses | Línea base + 10 puntos | Plataforma de ventas |
| Eventos de seguridad en sesiones | 0 caídas | `eventos_seguridad` y pedidos de ayuda |
| Confianza del equipo en los datos («confío en estos datos») | ≥ 4 de 5 | Encuesta trimestral |
| Geriatras que reciben un resumen con sección de movimiento | Medir línea base | Resúmenes enviados |

## Fuentes de la investigación que respaldan las decisiones

- Validación de Apple Vision para rango de hombro frente a captura 3D (sobreestima, R² > 0,93): https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10818695/
- Prueba de levantarse de la silla con captura sin marcadores (ICC 0,928 y 0,995; cámara a 2,5 m): https://pmc.ncbi.nlm.nih.gov/articles/PMC12773808/
- Doble tarea cognitivo-motora en personas mayores (metaanálisis 2025): https://pubmed.ncbi.nlm.nih.gov/40410069/
- Doble tarea y función ejecutiva en deterioro cognitivo leve o demencia: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12043736/
- Vivifrail, ejercicio multicomponente (ECA, SPPB +1,40): https://onlinelibrary.wiley.com/doi/full/10.1002/jcsm.12925
- Exergames y caídas (metaanálisis, JMIR Aging 2026): https://aging.jmir.org/2026/1/e89807
- Reglamento RTCR 505:2022 de equipo y material biomédico: https://www.ministeriodesalud.go.cr/index.php/biblioteca-de-archivos-left/documentos-ministerio-de-salud/tramites/registro-de-equipo-material-biomedico/6717-reglamento-rtcr-505-2022-equipo-y-material-biomedico-clasificacion-registro-importacion-etiquetado-publicidad-vigilancia-y-control/file
- Ley 8968 en la práctica (inscripción ante la PRODHAB): https://navhera.com/blog/ley-8968-en-la-practica/
