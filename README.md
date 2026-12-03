# Turno de Noche — Nodo Tomebamba

Un videojuego 3D de misterio y tensión para aprender a operar un centro de datos: nueve turnos en un nodo ficticio de Cuenca donde cada tarea enseña algo real (temperatura según ASHRAE, UPS y generador, cableado, VLAN, cambios, respaldos, incendio y análisis de causa raíz) y, si las descuidas, el edificio se oscurece.

![CI](https://github.com/DiegoFranciscoG/turno-de-noche-nodo/actions/workflows/ci.yml/badge.svg) ![Licencia](https://img.shields.io/badge/licencia-MIT-blue) ![Three.js](https://img.shields.io/badge/Three.js-r187-000000) ![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6) ![Vite](https://img.shields.io/badge/Vite-8-646cff) ![Campaña](https://img.shields.io/badge/campa%C3%B1a-9%20cap%C3%ADtulos%20jugables-2e7d32)

## Demo
No hay demo publicada: el juego se ejecuta en local en dos minutos (ver [Cómo ejecutar en local](#cómo-ejecutar-en-local)). No tiene cuentas, registro ni usuario de prueba: se juega directamente.

> Ficción educativa con escenas de tensión y sustos repentinos (se pueden desactivar). No reemplaza la capacitación certificada. El trabajo eléctrico real solo lo hace personal calificado.

## Capturas
| Menú y campaña | Turno en el NOC | Tarea en el monitor |
|---|---|---|
| ![Menú principal con los nueve capítulos](docs/capturas/menu.png) | ![El operador en el NOC con la hoja de turno](docs/capturas/turno.png) | ![Ejercicio de consumo por circuito en el monitor](docs/capturas/tarea.png) |

## Problema que resuelve
Las empresas no dejan entrar a estudiantes a una sala de cómputo, y nadie puede provocar un corte de energía o una falla de enfriamiento para practicar. Se estudia con diapositivas y se llega al primer trabajo sin haber tomado nunca una decisión bajo presión. Este juego convierte esas decisiones en la forma de llegar al final del turno: sin riesgo, desde el navegador y sin entregar datos personales.

## Funcionalidades
- **Campaña de nueve capítulos**, todos jugables: 0 · Primer turno (garita, recorrido y plano), 1 · Calor en la fila C (cámara térmica, baldosas y paneles ciegos), 2 · El corte (ATS, generador, autonomía del UPS y circuitos A/B), 3 · Etiquetas cruzadas (localizador de tonos, registro y certificación), 4 · La VLAN fantasma (VLAN, subredes y tabla MAC), 5 · Cambio sin permiso (prioridad, relojes sincronizados y registro de cambios), 6 · Respaldo de medianoche (RPO, RTO, 3-2-1 y restauración), 7 · Humo en la sala (detección temprana y aislar un circuito) y 8 · El informe (tablero de evidencias, cinco porqués y cadena de custodia). También queda el turno de práctica "El corte".
- **Un misterio que se resuelve con pruebas**: cada capítulo deja pistas sobre un servidor escondido en el rack C7; se anotan en un expediente y el capítulo 8 las une en un informe.
- **Tareas que se hacen en su lugar**: caminas hasta el pasillo frío, la sala eléctrica, la garita o el escritorio y usas los equipos (cámara térmica, baldosas, paneles, tablero de cargas, ATS, libro de ingreso, plano) o lees datos reales del turno en el monitor (consumo por circuito, tabla MAC, registro de cambios, bitácoras) para decidir.
- **Rosa pregunta, no da la respuesta**: cada opción equivocada explica por qué no y vuelve a preguntar; la respuesta correcta cambia de lugar.
- **Turno de día que se oscurece si fallas**: de 08:00 a 16:00 con el edificio iluminado. Cada tarea que se acerca a su plazo oscurece la escena y cada tarea vencida deja oscuridad permanente; con la luz apagada del todo, pierdes, y en la oscuridad despierta la amenaza.
- **Guía hacia cada tarea**: la línea "Ahora" dice el paso que toca, una baliza marca el lugar y "Llévame" (G) camina hasta allí.
- **Voces humanas**: más de 300 frases grabadas de antemano con Kokoro-82M (Apache-2.0); funcionan sin conexión y no envían texto a ningún servicio.
- **Caminas a donde quieras, en primera o tercera persona**: teclado, ratón o pantalla táctil; cada acción también tiene un botón accesible.
- **Adaptable**: tres dificultades, sustos desactivables, reducir movimiento, subtítulos, teclado completo, celular horizontal y escritorio.
- **Informe del turno** con puntaje por tarea y la lección de cada una; progreso, ajustes y expediente guardados en el dispositivo con suma de verificación y migraciones.

## Arquitectura
```mermaid
flowchart LR
  DATA[data/*.json<br/>hojas de turno, ejercicios,<br/>instalación, textos] -->|validado con Valibot| SIM[src/sim<br/>TypeScript puro y determinista]
  INK[story/*.ink<br/>guion por capítulo] -->|compilado en el build| STORY[src/story]
  SIM --> SESSION[src/app/session<br/>servicio del turno]
  SESSION --> CTRL[src/app<br/>controlador, campaña,<br/>modelo de la interfaz]
  STORY --> CTRL
  CTRL --> VIEW3D[src/three<br/>Three.js: edificio, operador, amenaza]
  CTRL --> UI[src/ui<br/>HUD, monitor y paneles en DOM]
  VIEW3D -. solo dibuja .-> CTRL
```
La simulación no sabe nada de 3D ni de DOM: recibe acciones y devuelve un estado nuevo. Cada misión comprueba **hechos** del estado (`power.source = generator`, `exercise.pdu-anomaly = true`), nunca respuestas guardadas.

## Stack y por qué
| Capa | Tecnología | Motivo |
|---|---|---|
| Motor 3D | Three.js r187 | MIT, sin dependencias, liviano y con posprocesado incluido |
| Lenguaje y build | TypeScript 6.0 + Vite 8 | Tipado estricto y un sitio estático que no necesita servidor |
| Simulación | TypeScript puro + Valibot | Determinista con semilla y con los datos validados al arrancar |
| Guion | ink + inkjs 2.4 | Los guionistas editan en Inky sin tocar código; se compila en el build |
| Audio | Web Audio + ZzFX; voces en MP3 | Efectos sintetizados sin archivos de terceros; voces grabadas una vez, sin servicios externos |
| Pruebas | Vitest, fast-check, Playwright, axe-core | Unitarias, por propiedades, de punta a punta y de accesibilidad |
| Contenedor | nginx sin root (imagen fija) | El build estático servido con cabeceras de seguridad |

## Modelo de datos
```mermaid
erDiagram
  CHAPTER ||--|| SHIFT : "data/shifts/chapter-N.json"
  CHAPTER ||--|| INK_SCRIPT : "story/chapters/chapter-N.ink"
  SHIFT ||--|{ MISSION : contiene
  SHIFT ||--o{ EXERCISE : "datos para decidir"
  MISSION ||--|{ STEP : "comprueba un hecho"
  STEP }o--o| EXERCISE : "exercise.<id>"
  CHAPTER ||--o{ CLUE : "suma al expediente"
  CLUE }o--|| EVIDENCE_BOARD : "capítulo 8"
  SAVE ||--o{ SHIFT_PROGRESS : "por turno"
  SAVE ||--o{ CLUE : expediente
```
Detalle de entidades, campos, restricciones y reglas en [docs/modelo-datos.md](docs/modelo-datos.md), derivado de las fuentes de [docs/investigacion.md](docs/investigacion.md). El guion y sus convenciones están en [docs/guion.md](docs/guion.md).

## Cómo ejecutar en local
**Con Docker** (no hace falta Node):
```bash
docker compose up --build   # http://localhost:8080
```
**Sin Docker** (Node.js 26 LTS):
```bash
npm ci
npm run dev                 # http://localhost:5173
```
Para jugar en un celular de la misma red Wi-Fi: `npm run build` y luego `npm run preview:lan`, y abre la dirección "Network" que muestra la consola.

## Variables de entorno
El juego no usa variables de entorno ni secretos: es un sitio estático sin servidor propio.

| Variable | Uso | Valor |
|---|---|---|
| — | Ninguna | Ver [.env.example](.env.example) |

## API
No aplica: el juego no tiene servidor ni API. Todo corre en el navegador.

## Tests y cobertura
```bash
npm test             # unitarias y por propiedades (Vitest + fast-check) con cobertura
npm run test:e2e     # Playwright: flujos, CSP, cero peticiones externas, accesibilidad y rendimiento
```
- Más de 300 pruebas unitarias, entre ellas: los nueve capítulos se completan con 100 puntos jugando solo con las acciones del juego; el guion compila, no tiene nudos inalcanzables ni callejones sin salida y cada línea con voz tiene su grabación (T-05); la misma semilla da la misma partida (T-01); el guardado detecta ediciones y migra versiones (T-08).
- Cobertura de la lógica de negocio (`src/sim`, `src/app`, `src/save`) por encima del 70 % exigido.
- En el CI corren además gitleaks, lint, formato, tipos, build, Playwright y la construcción de la imagen Docker.

## Despliegue
No está desplegado. El build (`npm run build`) es un sitio estático en `dist/` que se puede servir desde cualquier hosting estático, y la imagen Docker lo sirve con nginx sin root.

## Seguridad aplicada
- Sin servidor, cuentas, analítica ni cookies; ningún dato personal (LOPDP). Personajes, tarjetas y bitácoras son ficticios.
- CSP en etiqueta `meta`: solo recursos del propio origen, sin código en línea ni `eval`; nginx agrega `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`.
- Contenedor con imágenes de versión fija, usuario sin privilegios, sistema de archivos de solo lectura, sin capacidades y con healthcheck.
- Datos del juego validados con Valibot al arrancar; la interfaz escribe solo con `textContent` (sin `innerHTML`).
- Dependencias con versión exacta, Dependabot semanal y escaneo de secretos con gitleaks en cada push. Detalle en [SECURITY.md](SECURITY.md).

## Decisiones técnicas
- **Simulación separada del 3D**: las reglas viven en `src/sim` y `src/app/session.ts` y se prueban sin navegador; la vista solo dibuja.
- **Validación por hechos, no por respuestas**: cada paso revisa el estado simulado, así no hay respuestas guardadas que copiar.
- **Ejercicios como datos**: los capítulos 2 a 8 comparten un mismo motor; cada ejercicio trae sus tablas, opciones, respuesta y el error con su explicación, y la hoja de turno se rechaza si un error no tiene explicación.
- **El guion se prueba como código**: compilación sin advertencias, recorrido de todas las opciones y coherencia entre guion, hoja de turno y voces.
- **Voces grabadas una vez**: las líneas con voz no llevan valores que cambien con la semilla; esos valores se leen en la interfaz.
- **Paso fijo de 0,1 s y semilla visible**: el resultado no depende de los FPS y una partida se puede repetir igual.
- **Sin esperas**: sin tareas en curso el reloj se adelanta; los plazos solo corren con la tarea activa.
- **TypeScript 6.0 y no 7.0**: typescript-eslint 8.73 solo admite TypeScript menor a 6.1.

## Roadmap
- [x] D1: investigación, modelo de datos, plan y prototipos.
- [x] D2 a D7: CI, guardado versionado, núcleo del turno, energía, respaldos, incidentes, atmósfera, 3D y amenaza.
- [x] D8: guion de los nueve capítulos en ink con su prueba T-05.
- [x] D9: capítulos 0 y 1 jugables, menú de capítulos, expediente y voces.
- [x] Campaña completa: capítulos 2 a 8 jugables con su motor de ejercicios, voces, Docker y CI.
- [ ] Arte final con modelos CC0, música generativa y juego sin conexión (PWA).
- [ ] Pruebas en celulares reales y con estudiantes; revisión docente de los supuestos S-03 y S-05.

## Fuentes de datos y licencias
- Rangos térmicos: ASHRAE TC 9.9, *Thermal Guidelines for Data Processing Environments*, 5.ª ed. (2021); valores citados con palabras propias.
- Infraestructura y cableado: ANSI/TIA-942-C (2024), TIA-606-D y documentación de Fluke Networks; redes: RFC 950, RFC 1918, RFC 5905, RFC 7938 y documentación de Junos.
- Respaldo: CISA (*#StopRansomware Guide*, 3-2-1) y NIST (RPO, RTO, cadena de custodia). Causa raíz: NHS England (cinco porqués).
- Gestión de servicios: ITIL® (Version 5); ITIL® es marca registrada de AXELOS Limited (grupo PeopleCert).
- Fuentes tipográficas: Cormorant Garamond y Jost (SIL OFL 1.1), autoalojadas con Fontsource.
- Voces: grabadas con Kokoro-82M v1.0 (Apache-2.0, entrenado con audio permisivo) mediante kokoro-onnx (MIT). espeak-ng (GPL-3.0) solo se usa en la computadora que graba y no forma parte del juego. Para regenerarlas: [tools/voces/README.md](tools/voces/README.md).
- Lista completa con enlaces, fechas y supuestos en [docs/investigacion.md](docs/investigacion.md).

## Autor
**Diego Francisco Granda Zhingre** · [GitHub](https://github.com/DiegoFranciscoG) · LinkedIn (enlace pendiente)

Código bajo licencia MIT ([LICENSE](LICENSE)).
