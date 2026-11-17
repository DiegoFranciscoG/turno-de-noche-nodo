# Plan por días

Estimación del plan original: unas 125 horas en 10 fases. Aquí se reparte en 18 jornadas de 7 a 8 horas. Cada paso entra con sus pruebas y un commit pequeño (Conventional Commits). Al cerrar cada fase se explican las decisiones técnicas y cómo defenderlas.

| Día | Fase | Entregable | Pruebas |
|---|---|---|---|
| D1 | F1 Verificación y prototipo | `docs/investigacion.md`, `docs/modelo-datos.md`, `docs/verificacion.md`, este plan y prototipo de la fila C (rack interactivo + cámara térmica) corriendo en el celular. **Se detiene hasta el OK.** | Determinismo y altitud del prototipo, CSP, cero peticiones externas, accesibilidad básica |
| D2 | F2 Esqueleto definitivo | CI en GitHub Actions (gitleaks, lint, pruebas, build) con badge; Dependabot; estructura final de `src/`; guardado con versión, suma de verificación y migraciones; carga de datos validada con Valibot | T-01, T-08 |
| D3 | F2 Núcleo: térmica | Modelo de rejilla de baldosas, flujo de aire, recirculación y temperatura de entrada por servidor; rango efectivo por clase y altitud | T-03 (térmica con casos calculados a mano) |
| D4 | F2 Núcleo: energía | Diagrama unifilar (red, ATS, generador, UPS, PDU A/B), carga por circuito, autonomía, N+1, 2N y PUE | T-03 (eléctrica) |
| D5 | F2 Núcleo: cableado, red, servicios, respaldo e incendio | Patch panels, certificación, spine-leaf, VLAN, subredes, tabla MAC, tickets, bitácoras, copias, RPO/RTO, detección y protocolo | T-02 (fast-check con miles de semillas), T-04 |
| D6 | F3 Escenas | Escenas de Phaser, luz nocturna, cámara, controles táctiles y de teclado | Prueba de humo de cada escena |
| D7 | F3 Interfaz | Diálogos, expediente, tablero de evidencias, ajustes (volumen, voces, texto grande, reducir movimiento) | T-10 (axe-core) |
| D8 | F4 Guión | Capítulos 0 a 8 en ink con etiquetas de fondo, música, mecánica y voz | T-05 (sin nudos inalcanzables ni callejones) |
| D9 | F5 Capítulos 0 y 1 | Recorrido guiado y misión térmica con evaluación, pistas en tres niveles y reintento con otra semilla | Integración por capítulo |
| D10 | F5 Capítulo 2 | Energía: prueba de transferencia, autonomía, equilibrio A/B | Integración |
| D11 | F5 Capítulo 3 | Cableado: localizador, mapa de patch panel, certificación | Integración |
| D12 | F6 Capítulo 4 | Redes: terminal de solo lectura, subredes, MAC desconocida | Integración |
| D13 | F6 Capítulo 5 | Incidentes y cambios: tickets, prioridad, línea de tiempo | Integración |
| D14 | F6 Capítulo 6 | Respaldo: estrategia 3-2-1, restauración dentro del RTO | Integración |
| D15 | F7 Capítulos 7 y 8 | Crisis de humo con protocolo y tiempo; informe final con cinco porqués y cadena de custodia; revelación | T-09 (recorrido completo automático) |
| D16 | F8 Arte, audio y voces | Escenarios vectoriales, cinemática, música con Tone.js, efectos con ZzFX, voces con Kokoro (script en `tools/` que no se publica) | Peso total y formatos |
| D17 | F9 Seguridad y publicación | CSP final, PWA sin conexión, Docker (nginx sin root, healthcheck), workflow de GitHub Pages sin publicar, CodeQL, `CREDITOS.md`, `LICENSE-CONTENT` (CC BY 4.0), README completo con capturas | T-06, T-07, T-11, T-12 |
| D18 | F10 Prueba con estudiantes | Guía de sesión, formulario en papel, ajustes de dificultad y revisión técnica de un docente de TI | Lista de hallazgos |

Después de D18: "VOY A SUBIR" cuando tú lo decidas.

## Cambios respecto al plan original
- **CI desde D2** (el original la dejaba en la fase 9): así cada commit queda verificado desde el principio.
- **Guardado y migraciones en D2**: el modelo de datos los necesita antes de construir capítulos.
- **Docker en D17**: el juego es estático; la imagen sirve el build con nginx y cabeceras de seguridad completas para probar en local.

## Riesgos y cómo se mitigan
| Riesgo | Mitigación |
|---|---|
| Voces en español de Kokoro con calidad baja (sin calificación publicada) | Escuchar las tres voces en D16 antes de comprometerse; las voces son opcionales y los subtítulos siempre están activos |
| Phaser 4 es reciente (abril 2026) y tiene menos ejemplos que Phaser 3 | La lógica vive en `src/sim` sin Phaser; las escenas son una capa delgada |
| Contenido técnico con errores | Fuentes oficiales en `docs/investigacion.md`, supuestos marcados y revisión docente en D18 |
| Rendimiento en celulares de gama media | Medición de FPS con CPU limitada en Playwright desde D1 |
