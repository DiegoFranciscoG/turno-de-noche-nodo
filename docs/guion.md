# Guion de la campaña (D8)

Los nueve capítulos del plan escritos en ink, uno por turno de trabajo. Este documento es la referencia para quien escriba o revise el guion: qué pasa en cada capítulo, quién habla, qué etiquetas entiende el juego y qué comprueban las pruebas. Los datos técnicos que dicen los personajes salen de [investigacion.md](investigacion.md) (reglas R-C01 a R-C08 y las anteriores); lo que no se pudo verificar está marcado como supuesto.

## 1. Marco
- **Turno de día, 08:00 a 16:00**, con el edificio iluminado, como el turno jugable actual. Si se descuidan las tareas, el edificio se oscurece; con la oscuridad total el turno se pierde.
- **Rosa Guamán es la jefa del turno de noche**: a las 08:00 te entrega el turno y se va, y desde casa te llama o te habla por radio. A las 16:00 te llama para cerrar.
- **Lo raro pasa de madrugada**, cuando tú no estás. Cada mañana encuentras sus consecuencias en las mediciones y en las bitácoras. Por eso el juego se sigue llamando *Turno de Noche*: la historia ocurre de noche y tú la reconstruyes de día.

## 2. Personajes
| Id en el guion | Personaje | Cómo habla | Voz (Kokoro, al grabar) |
|---|---|---|---|
| `ROSA` | Ing. Rosa Guamán, jefa del turno de noche | Tutea. Exigente y justa: pregunta y deja pensar; después de una respuesta equivocada explica por qué no y vuelve a preguntar. Nunca da la respuesta antes | `ef_dora` |
| `ANDRES` | Andrés Ortiz, ingeniero de redes | Tutea, escribe por el chat del NOC. Rápido, sarcástico, siempre con el café frío | `em_alex` |
| `WILSON` | Don Wilson Pauta, electricista | Trata de usted. Habla de seguridad antes que de todo ("de ley", "chuta") | `em_santa` |
| `CARMEN` | Doña Carmen Sigüenza, guardia de acceso | Trata de usted ("operador"). Conoce cada tarjeta y cada cara; lo anota todo | `ef_dora`, más lenta |
| `MAURICIO` | Mauricio Vélez, contratista de climatización | Amable y apurado, siempre "de paso" | `em_santa`, más rápida |
| `HOSPITAL` | Sistemas del hospital (cliente) | Formal, por teléfono | `em_alex` |

Todos son ficticios (S-21). El jugador no tiene voz: sus respuestas son las opciones, escritas en primera persona.

## 3. La verdad del misterio
Mauricio tenía acceso legítimo para mantener la climatización. Escondió en el rack C7 un servidor sin registrar para minar criptomonedas con la energía y el enfriamiento del Nodo. Para ocultarlo cambió etiquetas, lo conectó a la red de gestión por un puerto que no está en el plano y programó una tarea que borraba sus registros cada noche. Cada falla de la campaña es una consecuencia de ese equipo. El jugador no acusa a nadie: junta pruebas con procedimientos correctos y las entrega en un informe.

"El técnico sin rostro" que los guardias ven en la CAM 1 de madrugada era Mauricio con una gorra reflectiva: en infrarrojo, la cinta brilla tanto que no se le ve la cara (S-13). La última línea de la campaña deja una duda, como corresponde al género.

## 4. Capítulos
| N.º | Título | Lo que aprende | Misiones (nudos) | Pistas |
|---|---|---|---|---|
| 0 | Primer turno | Espacios del centro de datos, control de acceso, seguridad al trabajar | `registration`, `tour`, `zones_map` | `visitas_de_madrugada` |
| 1 | Calor en la fila C | Pasillo frío y caliente, medir en la entrada, límite por altitud, paneles ciegos y baldosas | `thermal_scan`, `tiles_panels`, `c7_inventory` | `c7_calienta_vacio` |
| 2 | El corte | Prueba de transferencia, ATS, autonomía del UPS, cargas críticas, PUE, N+1, circuitos A y B | `transfer_test`, `ups_autonomy`, `pdu_balance` | `c7_circuito_b` |
| 3 | Etiquetas cruzadas | Etiquetado y registros, localizador de tonos, certificación, 90 m y 100 m | `trace_cable`, `patch_map`, `certify_link` | `etiquetas_cambiadas`, `puerto_fuera_de_plano` |
| 4 | La VLAN fantasma | Spine-leaf, VLAN de gestión, subredes, tabla MAC contra inventario, direcciones administradas localmente | `read_terminal`, `subnet_calc`, `mac_table` | `mac_sin_registro` |
| 5 | Cambio sin permiso | Incidente o cambio, prioridad, relojes sincronizados, registro de cambios | `ticket_triage`, `timeline`, `change_review` | `tarjeta_0213`, `tarea_sin_aprobar` |
| 6 | Respaldo de medianoche | RPO y RTO, 3-2-1, copias fuera de línea, prueba de restauración | `backup_strategy`, `restore_test` | `bitacoras_en_cinta` |
| 7 | Humo en la sala | Detección temprana, cuándo no usar el paro de emergencia, aislar un solo circuito | `smoke_alarm`, `isolate_circuit` | `servidor_oculto` |
| 8 | El informe | Hechos y suposiciones, tablero de evidencias, cinco porqués, cadena de custodia, acciones correctivas | `evidence_board`, `five_whys`, `chain_of_custody`, `report` | — (usa todas las anteriores) |

El listado exacto, con las reglas de cada capítulo, está en `data/story/chapters.json`.

## 5. Cómo está escrito un capítulo
- Un archivo por capítulo: `story/chapters/chapter-N.ink`, editable en Inky.
- **Entradas**: `handover` (la entrega de las 08:00, igual que la primera misión de la hoja de turno), un nudo por misión (el juego salta a él cuando la misión empieza), los **nudos de evento** y `closing` (la llamada de las 16:00). Cualquier otro nudo tiene que ser destino de un desvío.
- **Nudos de evento** (opcionales, declarados en `events`): `<misión>_<paso>` se abre al cumplir ese paso y `<misión>_done` al cumplir la misión, con guiones bajos en vez de guiones. Así un personaje habla cuando el jugador llega al lugar, no antes: en el capítulo 0, Doña Carmen habla en la garita (`registration_go`) y Don Wilson en la sala eléctrica (`tour_electrical_room`).
- **Preguntas de Rosa**: una reunión con etiqueta (`- (pregunta_x)`), opciones de una sola vez (`*`) y, en cada opción equivocada, una explicación que no dice la respuesta y vuelve a la pregunta. La opción correcta confirma y explica por qué. Como cada opción equivocada desaparece al elegirla, toda pregunta termina. La opción correcta cambia de lugar entre preguntas, para que nadie aprenda a elegir siempre la última.
- **Valores que escribe el juego**: los `VAR` del inicio de cada archivo traen un valor por defecto y el juego los escribe antes de abrir cada nudo (`src/app/story-vars.ts`). **Las líneas con voz no usan valores que cambian con la semilla**, porque cada frase se graba una sola vez: el número o la dirección se lee en la interfaz (la cámara térmica, la terminal, la bitácora) y el personaje se refiere a él ("lo que marca la cámara", "ese puerto"). `limite_max` sí se puede decir: depende de la altitud del Nodo, no de la semilla. Los capítulos 3 a 8 todavía usan `VAR` en líneas con voz; se ajustan al volverse jugables.
- **Estilo**: líneas de hasta 280 caracteres y opciones de hasta 60, para que se lean en el celular. Expresiones de Cuenca con moderación ("¡Arrarray!", "chuta", "de ley").

## 6. Etiquetas
Las etiquetas `#` van en su propia línea y se aplican a la línea siguiente. Los valores permitidos están en `data/story/tags.json`.

| Etiqueta | Para qué sirve | Ejemplo |
|---|---|---|
| `fondo` | Lugar de la escena; sigue vigente hasta el próximo `fondo` | `# fondo: pasillo_frio` |
| `musica` | Ambiente musical; sigue vigente hasta el próximo cambio | `# musica: tension_alta` |
| `voz` | Por dónde llega la voz: `presencial`, `radio`, `telefono` o `chat` (el juego le pone el filtro de radio o de teléfono) | `# voz: radio` |
| `mecanica` | Activa la mecánica de la misión; va al inicio de cada nudo de misión | `# mecanica: termica_fila_c` |
| `entrega` | Cumple el paso "Escucha la entrega de turno" | `# entrega: leida` |
| `pista` | Registra una pista del misterio en el expediente | `# pista: c7_circuito_b` |
| `evidencia` | En el capítulo 8, pone en el tablero una pista de un capítulo anterior | `# evidencia: tarjeta_0213` |

## 7. Qué comprueba la prueba T-05
`tests/unit/chapters.test.ts` recorre cada capítulo y falla si:
- el guion no compila o deja advertencias;
- hay un nudo inalcanzable (ni entrada ni destino de un desvío) o una misión del listado sin nudo;
- algún camino, probando todas las opciones, termina sin `END` o se queda sin opciones (callejón sin salida);
- habla un personaje que no está declarado, una línea pasa de 280 caracteres o una opción pasa de 60;
- aparece una etiqueta desconocida o un valor fuera del catálogo;
- falta alguno de los nueve capítulos del plan;
- la entrega no la abre Rosa, no tiene al menos una pregunta o algún camino no marca `entrega: leida`;
- una pregunta no tiene exactamente una respuesta correcta y al menos una equivocada que vuelve a ella;
- la respuesta correcta queda en la primera o en la última posición en más de dos tercios de las preguntas;
- una misión no declara su `fondo` y su `mecanica`;
- en un capítulo jugable, la hoja de turno no empieza con `handover`, una misión no tiene su nudo (o al revés) o un nudo de evento no corresponde a un paso o a una misión real;
- una pista no está declarada en su capítulo, se repite en otro, o el tablero del capítulo 8 usa una pista que no existe o deja alguna afuera.

## 8. Capítulos jugables y lo que falta
- **Jugables**: los nueve capítulos, cada uno con su hoja de turno en `data/shifts/chapter-N.json`. Un capítulo es jugable cuando tiene esa hoja: el menú lo habilita, la T-05 compara guion y hoja de turno, y la herramienta de voces graba sus líneas. El turno de práctica (`story/shift-01.ink`) sigue en el menú.
- **Ejercicios (capítulos 2 a 8)**: cada hoja de turno trae `exercises`: datos para leer (consumo por circuito, tabla MAC, registro de cambios, bitácoras…), opciones, la respuesta y el error con su explicación. Se resuelven sentado en el monitor (pestaña Tareas) o de pie en su sala, y dejan el hecho `exercise.<id>` que comprueban las misiones. Las pistas suenan en el nudo `_done` de la misión donde se encuentran.
- **Voces**: `tools/voces` graba las líneas de los turnos jugables; la prueba de voces falla si a alguna le falta su grabación o si usa un valor de la semilla.
- **Revisión docente**: el protocolo de humo (S-05) y las definiciones de N+1 y 2N (S-03) necesitan el visto bueno de un docente antes de publicar.
