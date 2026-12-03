# Turno de Noche — Nodo Tomebamba

Terror en 3D en el turno de noche de un centro de datos ficticio de Cuenca: cumples las tareas de tu hoja de turno antes de que venza su plazo mientras algo recorre el edificio. Cada tarea enseña algo que un estudiante de TI y TICs necesita saber (temperatura según ASHRAE, UPS, ATS y generador, respaldo 3-2-1, prioridad de incidentes) y, cuanto más cerca está un plazo, más se enrarece todo.

![CI](https://github.com/DiegoFranciscoG/turno-de-noche-nodo/actions/workflows/ci.yml/badge.svg) ![Licencia](https://img.shields.io/badge/licencia-MIT-blue) ![Three.js](https://img.shields.io/badge/Three.js-r187-000000) ![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6) ![Estado](https://img.shields.io/badge/estado-turno%201%20jugable-orange)

**Demo:** pendiente (se publicará en GitHub Pages en la fase 9). No hay cuentas ni registro.

> Ficción educativa con escenas de tensión y sustos repentinos (se pueden desactivar). No reemplaza la capacitación certificada. El trabajo eléctrico real solo lo hace personal calificado.

## Problema que resuelve
Las empresas no dejan entrar a estudiantes a una sala de cómputo, ni se puede provocar un corte de energía o una falla de enfriamiento para aprender. Se estudia con diapositivas y se llega al primer trabajo sin haber tomado nunca una decisión bajo presión. Este juego convierte esas decisiones en la forma de sobrevivir a la noche, sin riesgo y sin entregar datos personales.

## Funcionalidades
Hechas:
- **Campaña por capítulos**: el menú muestra los nueve capítulos; ya se juegan el **0 · Primer turno** (firmar el libro de la garita, recorrer el Nodo y marcar las zonas en el plano del monitor) y el **1 · Calor en la fila C** (medir con la cámara térmica y dejar la fila en rango, hasta que el C7 deja la primera pista). Los demás aparecen como "próximamente" y el turno de práctica "El corte" sigue disponible.
- **Expediente**: cada pista del misterio se anota una vez en el dispositivo y se avisa en pantalla.
- **Sin esperas**: cuando no hay ninguna tarea en curso, el reloj se adelanta hasta la próxima; los plazos no cambian.
- **Turno de día que se oscurece si fallas**: el turno va de 08:00 a 16:00 con el edificio iluminado. Cada tarea que se acerca a su plazo oscurece la escena y cada tarea vencida deja oscuridad permanente; si la luz se apaga del todo, pierdes. En la oscuridad despierta la amenaza.
- **Guía hacia cada tarea**: la línea "Ahora" dice el paso que toca, una baliza marca el lugar en 3D y "Llévame" (G) camina hasta allí. Barras de luz, de tareas cumplidas y de pasos de cada tarea.
- **Introducción y voces humanas**: antes de empezar se explica qué hacer, cómo se gana y cómo se pierde. Rosa, Wilson, Carmen, Andrés, la llamada del hospital y el narrador hablan con voces grabadas de antemano con Kokoro-82M (Apache-2.0): suenan naturales en cualquier navegador y sin conexión. Si una frase no tiene grabación, la lee la voz del navegador.
- **Tareas físicas**: por ejemplo, reconectar el cable de red del servidor de respaldo en el rack D3 antes de reintentar la copia en la nube.
- **Hoja de turno con plazos reales**: cinco tareas que se abren entre las 08:00 y las 12:13 (recibir el turno, ronda de temperatura, corte de energía, verificar el respaldo nocturno y un acceso sin orden de trabajo). Cada una tiene pasos, contexto, tres pistas que cuestan puntos y una explicación al cumplirla o al vencer.
- **El plazo es la física**: en el corte, el tiempo disponible es la autonomía del UPS (energía ÷ carga); bajar cargas no críticas lo alarga y el ATS en manual explica por qué el generador no entró.
- **Tensión que se ve y se oye**: al acercarse un plazo crecen la niebla, el parpadeo suave de las luces, la pérdida de color, el tinte rojo, el latido y un dron grave. Todo bajo 3 cambios por segundo (WCAG 2.3.1).
- **Caminas por el Nodo en primera o tercera persona, a donde quieras**: empiezas de pie; sentarte al escritorio es opcional (E junto a la silla) y W, ↑ o R te levantan en cualquier momento. Un operador con chaleco de alta visibilidad y linterna recorre el NOC, los pasillos, la recepción, la sala de cómputo (entrando por la puerta de vidrio del NOC) y la sala eléctrica, con colisiones contra paredes y puertas. Teclado (WASD), ratón o pantalla táctil (palanca virtual); "Ir a" lo hace caminar solo, para quien juega solo con teclado.
- **Equipos que se usan de verdad**: en el pasillo frío, cámara térmica, baldosas y paneles ciegos; en la sala eléctrica, tablero de cargas, ATS y luces de fuente; en el NOC, puertas, luces y monitor. Te acercas, apuntas y pulsas E (o tocas), y cada acción también tiene un botón accesible.
- **Menú de videojuego**: advertencia de contenido, menú sobre la escena 3D (con la figura esperando al fondo del pasillo), dificultad, ajustes, controles y créditos; tipografía Cormorant Garamond y Jost, sin íconos.
- **Monitor con consolas**: cámaras con visión nocturna, consola de respaldos (regla 3-2-1), bitácora de accesos y mesa de servicio con matriz impacto × urgencia.
- **Amenaza ligada a la tensión**: se mueve más cuando estás bajo presión; no se mueve mientras la miras en su cámara; fuera del NOC no hay puertas y te avisa cuando entra a tu zona.
- **Guion en ink**: cinemática de apertura, entrega de turno de Rosa y una llamada o mensaje por tarea; el reloj se detiene mientras se lee.
- **Informe del turno** con puntaje por tarea y la lección de cada una; mejor puntaje y ajustes guardados en el dispositivo.
- **Adaptable**: tres dificultades (Aprendiz, Operador, Turno real), sustos desactivables, reducir movimiento, subtítulos, teclado completo, celular horizontal y escritorio, resolución adaptativa, cámara en primera o tercera persona.
- **Guardado local con suma de verificación y migraciones**: si alguien edita el progreso, el juego lo detecta y empieza de cero sin romperse.

Escrito y probado: el **guion de los nueve capítulos** (del primer turno al informe final), en ink, con etiquetas de lugar, música, voz y mecánica. Rosa pregunta y deja pensar; la prueba T-05 recorre cada camino. Ver [docs/guion.md](docs/guion.md).

Planificadas: jugar los capítulos 2 a 8 en 3D (D10 a D16), expediente técnico, tablero de evidencias, música generativa y juego sin conexión. Ver [docs/plan.md](docs/plan.md).

## Arquitectura
```mermaid
flowchart LR
  DATA[data/*.json<br/>normas, noches, textos] -->|validado con Valibot| SIM[src/sim<br/>TypeScript puro y determinista]
  INK[story/*.ink] -->|compilado en el build| STORY[src/story]
  SIM --> SESSION[src/app/session<br/>servicio del turno]
  SESSION --> CTRL[src/app<br/>controlador, modelo de la interfaz]
  STORY --> CTRL
  CTRL --> VIEW3D[src/three<br/>Three.js: edificio, cámaras, figura]
  CTRL --> UI[src/ui<br/>HUD accesible en DOM]
  VIEW3D -. solo dibuja .-> CTRL
```

## Stack y por qué
| Capa | Tecnología | Motivo |
|---|---|---|
| Motor 3D | Three.js r187 | MIT, sin dependencias, liviano y con posprocesado incluido |
| Lenguaje y build | TypeScript 6.0 + Vite 8 | Tipado estricto y sitio estático para GitHub Pages |
| Simulación | TypeScript puro + Valibot | Determinista con semilla y validable con pruebas |
| Guion | ink + inkjs 2.4 | Los guionistas editan en Inky sin tocar código |
| Audio | Web Audio + ZzFX; voces en MP3 | Zumbido de 60 Hz, ventiladores y efectos sintetizados, sin archivos de terceros; voces grabadas con Kokoro-82M que no envían texto a ningún servicio |
| Pruebas | Vitest, fast-check, Playwright, axe-core | Unitarias, por propiedades, de punta a punta y de accesibilidad |

## Modelo de datos
Ver [docs/modelo-datos.md](docs/modelo-datos.md), derivado de las fuentes en [docs/investigacion.md](docs/investigacion.md). La verificación de versiones, licencias y prototipos está en [docs/verificacion.md](docs/verificacion.md).

## Ejecutar en local
Requisitos: Node.js 26 LTS.
```bash
npm ci
npm run dev          # http://localhost:5173
```
Para probar en un celular de la misma red Wi-Fi:
```bash
npm run build
npm run preview:lan  # abre en el celular la dirección "Network" que muestra la consola
```
La imagen Docker con nginx llega en la fase 9.

## Variables de entorno
El juego no usa variables de entorno ni secretos (ver [.env.example](.env.example)).

## API
No aplica: el juego no tiene servidor ni API.

## Tests
```bash
npm test             # unitarias y por propiedades (Vitest + fast-check) con cobertura
npm run test:e2e     # Playwright: flujos, CSP, cero peticiones externas, accesibilidad y rendimiento
```

## Despliegue (gratis)
GitHub Pages con GitHub Actions (fase 9). Límites verificados: sitio publicado de máximo 1 GB y ancho de banda blando de 100 GB al mes.

## Seguridad aplicada
- Sin servidor, cuentas, analítica ni cookies.
- CSP en etiqueta `meta`: solo recursos del propio origen, sin código en línea ni `eval`.
- Texturas y geometría generadas en código; sin CDN externos; dependencias con versión exacta.
- Escaneo de secretos con gitleaks. Detalle en [SECURITY.md](SECURITY.md).

## Decisiones técnicas
- **Three.js en lugar de Babylon.js o Unity**: escenas en código y probables, paquete liviano (150 KB comprimido en el prototipo) y despliegue estático.
- **Simulación separada del 3D**: las reglas viven en `src/sim` y `src/app/session.ts` y se prueban sin navegador; la vista y la interfaz solo dibujan.
- **Validación por hechos, no por respuestas**: cada paso de una tarea revisa el estado simulado (por ejemplo, `power.source = generator`), así no hay respuestas guardadas que copiar.
- **El plazo del corte sale de la batería**: la misión no tiene minutos fijos; su plazo es la autonomía del UPS calculada en cada paso.
- **Tensión como función pura**: `atmosphereFor(tensión)` decide niebla, color, parpadeo y latido; se prueba que nada cambie más de 3 veces por segundo.
- **Paso fijo de 0,1 s**: el resultado no depende de los FPS del dispositivo.
- **Resolución adaptativa**: si el equipo no sostiene los cuadros por segundo, baja la resolución interna.
- **TypeScript 6.0 y no 7.0**: typescript-eslint 8.73 solo admite TypeScript menor a 6.1.

## Roadmap
- [x] Fase 1: verificación de versiones, licencias y normas; prototipos 2D y 3D.
- [x] D2: CI con GitHub Actions, Dependabot, guardado versionado; se retira el prototipo 2D.
- [x] D3: núcleo del turno (misiones, plazos, tensión, pistas, puntaje).
- [x] D4: energía (UPS, ATS, generador), respaldos y gestión de incidentes; servicio de sesión.
- [x] D5: atmósfera tétrica, cinemática, HUD de la hoja de turno y guion del turno 1.
- [x] D6: tres lugares en 3D con objetos interactivos y consolas del monitor.
- [x] D7: amenaza ligada a la tensión y al lugar, avisos accesibles e informe del turno.
- [x] D8: guion de los nueve capítulos en ink, adaptado al turno de día, con catálogo de etiquetas y prueba T-05.
- [x] D9: capítulos 0 y 1 jugables, menú de capítulos, expediente de pistas y voces grabadas de ambos capítulos.
- [ ] Fases 2 a 10: ver [docs/plan.md](docs/plan.md).

## Fuentes de datos y licencias
- Rangos térmicos: ASHRAE TC 9.9, *Thermal Guidelines for Data Processing Environments*, 5.ª ed. (2021); valores citados con palabras propias.
- Infraestructura: ANSI/TIA-942-C (2024). Gestión de servicios: ITIL® (Version 5); ITIL® es marca registrada de AXELOS Limited (grupo PeopleCert).
- Fuentes tipográficas: Cormorant Garamond y Jost (SIL OFL 1.1), autoalojadas con Fontsource.
- Voces: grabadas con el modelo Kokoro-82M v1.0 (Apache-2.0, entrenado con audio permisivo) mediante kokoro-onnx (MIT). espeak-ng (GPL-3.0) solo se usa en la computadora que graba y no forma parte del juego. Para regenerarlas: [tools/voces/README.md](tools/voces/README.md).
- Lista completa con enlaces y fechas en [docs/investigacion.md](docs/investigacion.md).

## Autor
**Diego Francisco Granda Zhingre** · [GitHub](https://github.com/DiegoFranciscoG) · LinkedIn (enlace pendiente)
