# Plan por días

## Cambio de rumbo: terror en 3D (17-nov-2026)
El juego pasa de una aventura 2D a un **survival horror en 3D en el turno de noche**: el jugador vigila el Nodo desde el NOC con cámaras de seguridad, administra la batería del UPS, cierra puertas y enciende luces mientras "el técnico sin rostro" recorre el edificio. Cada capítulo del plan original se convierte en **una noche**, y lo que el estudiante aprende (energía, enfriamiento, cableado, redes, cambios, respaldo, incendio) es justamente lo que le permite sobrevivir.

Se conserva todo lo construido que no depende del motor: la simulación pura (`src/sim`), el guion en ink, los datos validados con Valibot, la CSP, las pruebas y la interfaz en DOM. Lo único que cambia es la capa visual: **Phaser (2D) → Three.js (3D)**.

Límite de propiedad intelectual: se usan mecánicas del género (cámaras, energía limitada, una amenaza que se acerca), pero el nombre, los personajes, el arte, la música y los sonidos son originales. No se copia nada de otros juegos.

## Noches (capítulos)
| Noche | Lo que se aprende | Cómo se sobrevive | Pista del misterio |
|---|---|---|---|
| 0 · Primer turno | Espacios del centro de datos, control de acceso | Recorrido guiado de cámaras y puertas; noche tranquila | "El de climatización vino otra vez de madrugada" |
| 1 · Calor en la fila C | Pasillos frío/caliente, baldosas, paneles ciegos, 18–26,5 °C a 2550 m | Cámara térmica en el monitor; salir del NOC a reacomodar baldosas sin que la amenaza te alcance | El C7 se calienta sin inventario |
| 2 · El corte | UPS, autonomía (energía ÷ carga), ATS, generador, A/B, N+1, 2N, PUE | Cuidar la batería; transferir al generador con el procedimiento correcto | El circuito B del C7 consume de más |
| 3 · Etiquetas cruzadas | Cableado, etiquetado, certificación | Seguir un cable por las cámaras y certificarlo en la sala | Etiquetas cambiadas en el C7 |
| 4 · La VLAN fantasma | Spine-leaf, VLAN, subredes, tabla MAC | Terminal de solo lectura en el monitor | Una MAC sin registro en la VLAN de gestión |
| 5 · Cambio sin permiso | Incidentes, prioridad, cambios, configuración | Clasificar tickets y armar la línea de tiempo con relojes sincronizados | Tarjeta a las 02:13 sin orden de trabajo |
| 6 · Respaldo de medianoche | 3-2-1, RPO, RTO, copias inmutables | Restaurar un servicio dentro del RTO mientras la amenaza se acerca | Una copia inmutable conserva las bitácoras borradas |
| 7 · Humo en la sala | Detección temprana, agentes limpios, EPO, evacuación | Protocolo correcto bajo presión; aislar solo el circuito del C7 | El humo sale del equipo escondido |
| 8 · El informe | Causa raíz, cinco porqués, cadena de custodia | Tablero de evidencias y revelación | El contratista y el servidor de minería |

## Plan por días (unas 155 horas)
| Día | Fase | Entregable | Pruebas |
|---|---|---|---|
| D1 | F1 Verificación y prototipos | Investigación, modelo de datos, prototipo 2D de la misión térmica y prototipo 3D de la Noche "El corte" (UPS, cámaras, puertas, amenaza). **Se detiene hasta el OK.** | 81 unitarias; e2e de flujo, CSP, red, accesibilidad y rendimiento |
| D2 | F2 Esqueleto definitivo | CI (gitleaks, lint, pruebas, build) con badge; Dependabot; carga de noches por datos; guardado con versión, suma de verificación y migraciones; se retira Phaser | T-01, T-08 |
| D3 | F2 Núcleo: térmica y energía | Modelo de rejilla térmico; unifilar con ATS, generador, UPS, PDU A/B, N+1, 2N, PUE | T-03 |
| D4 | F2 Núcleo: cableado, red, servicios, respaldo, incendio | Patch panels, certificación, VLAN, subredes, tabla MAC, tickets, bitácoras, RPO/RTO, detección y protocolo | T-02, T-04 |
| D5 | F3 Motor 3D | Edificio modular definido por datos, cámaras, iluminación por sala, calidad adaptativa, perfiles móviles | Prueba de humo por sala |
| D6 | F3 Interacción 3D | Salir del NOC y caminar por la sala con riesgo; monitor con aplicaciones (CCTV, térmica, terminal, tickets) | T-10 |
| D7 | F3 La amenaza | IA por datos (rutas y agresividad por noche), animaciones, audio posicional, sustos accesibles | Determinismo de rutas |
| D8 | F4 Guion | Las 9 noches en ink con etiquetas de mecánica, música y voz | T-05 |
| D9 | F5 Noches 0 y 1 | Recorrido y calor en la fila C en 3D | Integración |
| D10 | F5 Noche 2 | El corte: transferencia ATS y generador | Integración |
| D11 | F5 Noche 3 | Cableado | Integración |
| D12 | F6 Noche 4 | Redes | Integración |
| D13 | F6 Noche 5 | Cambios y línea de tiempo | Integración |
| D14 | F6 Noche 6 | Respaldo | Integración |
| D15 | F7 Noche 7 | Humo y protocolo | Integración |
| D16 | F7 Noche 8 | Informe y revelación | T-09 |
| D17 | F8 Arte | Modelos y materiales CC0 (Kenney, Poly Haven, ambientCG), iluminación final, cinemática de apertura | Peso y CSP |
| D18 | F8 Audio y voces | Música con Tone.js, efectos ZzFX, voces Kokoro | Formatos |
| D19 | F9 Seguridad y publicación | PWA sin conexión, Docker (nginx sin root), workflow de GitHub Pages sin publicar, CodeQL, `CREDITOS.md`, `LICENSE-CONTENT`, README completo | T-06, T-07, T-11, T-12 |
| D20 | F9 Celulares reales | Pruebas en Android de gama media y en iPhone, ajustes de calidad | T-11 en dispositivo |
| D21 | F10 Prueba con estudiantes | Guía de sesión, formulario en papel, ajustes de dificultad, revisión de un docente de TI | Lista de hallazgos |

Después de D21: "VOY A SUBIR" cuando tú lo decidas.

## Riesgos y cómo se mitigan
| Riesgo | Mitigación |
|---|---|
| El 3D va lento en celulares modestos | Resolución adaptativa (ya en el prototipo), geometría instanciada, sin sombras dinámicas, presupuesto de luces por sala, medición en dispositivos reales en D20 |
| Las pruebas e2e del 3D son lentas en CI (sin GPU) | Reloj controlado de Playwright: solo se dibujan los cuadros necesarios |
| El terror puede no ser apto para todos | Advertencia al inicio, sustos desactivables, sin gore, sin destellos (WCAG 2.3.1) |
| Contenido técnico con errores | Fuentes oficiales en `docs/investigacion.md`, supuestos marcados y revisión docente en D21 |
| Voces en español de Kokoro con calidad baja | Escucharlas en D18 antes de decidir; subtítulos siempre activos |
