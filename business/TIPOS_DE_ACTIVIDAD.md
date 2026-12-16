# Tipos de actividad

Decidido el 16 de diciembre de 2026. El **tipo** dice *cómo se hace* la actividad; el **módulo** dice *qué entrena*. Los dos se combinan. La familia ve el tipo con un nombre corto.

| Tipo (código) | Equipo | Familia | Qué hace la familia | Cuáles | Con video |
|---|---|---|---|---|---|
| `paso_a_paso` | Actividad paso a paso | Juntos | Sigue la app con la persona: conversan, eligen, arman algo en pantalla | Cognición (sin juegos), reminiscencia, sentidos, música | 0 de 59 |
| `ejercicio` | Ejercicio acompañado | Ejercicio | Apoya el teléfono; la app cuenta en voz alta y la familia acompaña el movimiento | Gerontogimnasia y movimiento | 29 de 37 (las de movimiento no tienen) |
| `juego_mente` | Juego para la mente | Juego | Juegan en pantalla, con niveles | Juegos del pueblo y «Clasificar números» | 0 de 21 |
| `juego_movimiento` | Juego en movimiento | Juego en movimiento | Se mueven frente al teléfono y la app responde | Simón dice | 0 de 1 |
| `habito` | Hábito de la semana | Para la semana | Cocina una vez con los pasos a la vista y marca las veces que lo repite | Nutrición | 0 de 40 |
| `conocer` | Para conocer el programa | Para conocer | Mira un video o lee algo corto | Bienvenida | 5 de 7 |

**Con video** no es un tipo: es una marca (`tieneVideo`: medio «video» con archivo o enlace). Se ve en la tarjeta de la familia, en la vista previa y como filtro en la Biblioteca.

## Dónde está

- Base: enum `task_tipo` (los valores viejos `video`, `actividad`, `estrategia` y `neuroproteccion` siguen en el enum pero no se usan). `public.tipo_de_recurso(modulo, extras)` tiene la regla con la que se clasificaron los recursos el 16 de diciembre; un recurso nuevo toma el tipo que elige el equipo en el editor.
- Código: `TIPOS`, `tipoLabel` (equipo), `tipoFamilia`, `tipoDe` (pasa valores viejos a nuevos) y `tieneVideo`, en `src/lib/mediaResources.ts`.
- Se usa en: tarjeta de la semana y vista previa (familia); filtros de la Biblioteca (tipo y video), del selector de recursos y del editor de tareas; panel de Uso («Por tipo»).

## Regla de clasificación

1. Juegos del pueblo y «Clasificar números» (`extras.modo` interactiva o clasificar) → `juego_mente`.
2. Simón dice (`extras.modo` movimiento) → `juego_movimiento`.
3. Bienvenida → `conocer`.
4. Gerontogimnasia y movimiento → `ejercicio` (tienen «Cuándo parar»).
5. Nutrición → `habito`.
6. El resto → `paso_a_paso`.

Los minijuegos dentro de algunos ejercicios (colores, reacción, objetos) siguen siendo `ejercicio`. Si se sacan como juegos sueltos, pasan a `juego_movimiento`.
