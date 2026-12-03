# Plan por días

## Cambio de rumbo: terror en 3D (17-nov-2026)
El juego pasa de una aventura 2D a un **survival horror en 3D en el turno de noche**: el jugador vigila el Nodo desde el NOC con cámaras de seguridad, administra la batería del UPS, cierra puertas y enciende luces mientras "el técnico sin rostro" recorre el edificio. Cada capítulo del plan original se convierte en **una noche**, y lo que el estudiante aprende (energía, enfriamiento, cableado, redes, cambios, respaldo, incendio) es justamente lo que le permite sobrevivir.

Se conserva todo lo construido que no depende del motor: la simulación pura (`src/sim`), el guion en ink, los datos validados con Valibot, la CSP, las pruebas y la interfaz en DOM. Lo único que cambia es la capa visual: **Phaser (2D) → Three.js (3D)**.

Límite de propiedad intelectual: se usan mecánicas del género (cámaras, energía limitada, una amenaza que se acerca), pero el nombre, los personajes, el arte, la música y los sonidos son originales. No se copia nada de otros juegos.

## Ajuste del diseño: un turno laboral de misiones (17-nov-2026)
Con la misma estética, cada noche es un **turno de trabajo de 22:00 a 06:00** con su **hoja de turno**: tareas programadas (recibir el turno, ronda de temperatura, verificar respaldos) e **incidentes imprevistos** (un corte de energía, un acceso sin autorización). Cada tarea es una misión que enseña un tema, con:
- **Plazo realista**: lo que dura la batería del UPS, lo que tarda un servidor en apagarse por calor, el tiempo de respuesta de un incidente.
- **Tensión creciente**: cuanto más cerca está el plazo, más tétrico se vuelve todo (luces, sonido, niebla, la figura más cerca). Si el plazo vence, hay consecuencias y una explicación de qué faltó.
- **Aprendizaje explícito**: por qué importa, pasos del procedimiento, retroalimentación inmediata ante cada error, pistas en tres niveles que se ofrecen solas si el jugador se atasca, ficha del expediente al terminar e informe del turno al final.
- **Adaptable**: tres niveles de dificultad (Aprendiz, Operador, Turno real) que cambian plazos y agresividad; interfaz para celular y computadora; opciones de accesibilidad.
- **Guion coherente**: Rosa guía el turno por radio; cada evento del misterio aparece en la hoja de turno y en la bitácora.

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
| D2 | F2 Base sólida | CI (gitleaks, lint, formato, tipos, pruebas, build, e2e) con badge; Dependabot; guardado con versión, suma de verificación y migraciones; se retira Phaser y la página 2D | T-01, T-08 |
| D3 | F2 Núcleo del turno | Hoja de turno por datos, misiones con pasos, plazos y consecuencias, tensión que crece con el plazo, dificultad adaptable, pistas automáticas, puntaje | Propiedades de plazos y tensión |
| D4 | F2 Simulaciones de las misiones | Energía (red, ATS, generador, UPS, cargas críticas y no críticas, autonomía), tickets con prioridad impacto × urgencia, respaldo 3-2-1 y RPO; la térmica de la fila C se reutiliza | T-02, T-03 |
| D5 | F3 Atmósfera y HUD | Capa tétrica según la tensión (luz, niebla, color, latido), cinemática de apertura, hoja de turno y cuenta regresiva en el HUD. Se adelantó el guion del turno 1 (entrega de Rosa y un nudo por tarea) porque la primera tarea lo necesita | Seguridad visual (WCAG 2.3.1), T-05 |
| D6 | F3 Interacción 3D | Moverse por puntos de vista (NOC, pasillo frío, sala eléctrica), objetos interactivos (baldosas, paneles ciegos, tablero, ATS, generador) y el monitor con aplicaciones (cámaras, agenda, tickets, respaldo, bitácora) | T-10 |
| D7 | F3 La amenaza y el cierre | Amenaza ligada a la tensión y a dónde está el jugador, sustos accesibles, informe del turno con lo aprendido | T-09 (turno 1) |
| D8 | F4 Guion | Las 9 noches en ink con etiquetas de mecánica, música y voz. Hecho (19-nov-2026): adaptadas al turno de día, en `story/chapters` y descritas en [guion.md](guion.md); las voces se graban al volver jugable cada capítulo | T-05 |
| D9 | F5 Noches 0 y 1 | Recorrido y calor en la fila C en 3D. Hecho (19-nov-2026): capítulos 0 y 1 jugables desde el menú, con garita, plano de zonas, expediente y voces | Integración |
| D10 | F5 Noche 2 | El corte: transferencia ATS y generador. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D11 | F5 Noche 3 | Cableado. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D12 | F6 Noche 4 | Redes. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D13 | F6 Noche 5 | Cambios y línea de tiempo. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D14 | F6 Noche 6 | Respaldo. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D15 | F7 Noche 7 | Humo y protocolo. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | Integración |
| D16 | F7 Noche 8 | Informe y revelación. Hecho (3-dic-2026) con el motor de ejercicios por datos; ver [guion.md](guion.md) | T-09 |
| D17 | F8 Arte | Modelos y materiales CC0 (Kenney, Poly Haven, ambientCG), iluminación final, cinemática de apertura | Peso y CSP |
| D18 | F8 Audio y voces | Música con Tone.js, efectos ZzFX, voces Kokoro | Formatos |
| D19 | F9 Seguridad y publicación | PWA sin conexión, Docker (nginx sin root), workflow de GitHub Pages sin publicar, CodeQL, `CREDITOS.md`, `LICENSE-CONTENT`, README completo. Hecho en parte (3-dic-2026): Docker con nginx sin root y su prueba en CI, README completo; sin despliegue por decisión del autor | T-06, T-07, T-11, T-12 |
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
