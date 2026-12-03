# Modelo de datos

El juego no tiene servidor ni base de datos. Los datos viven en tres lugares:

| Capa | Dónde | Quién la escribe | Validación |
|---|---|---|---|
| **Contenido** (catálogos de normas, misiones, guión, sonidos) | `data/*.json`, `story/*.ink`, versionados en git | Autor y guionistas | Esquemas Valibot en pruebas y al cargar; el guión se compila en el build |
| **Estado de simulación** | Memoria del navegador | El núcleo `src/sim` a partir de misión + semilla | Tipos de TypeScript; determinista (misma semilla, mismo estado) |
| **Progreso y ajustes** | `localStorage` del dispositivo | El jugador al avanzar | Esquema Valibot + versión + suma de verificación |

Ninguna capa guarda datos personales (LOPDP, F45). Las referencias F-xx, R-xx y S-xx apuntan a [investigacion.md](investigacion.md).

## 1. Contenido, progreso y evidencias

```mermaid
erDiagram
  CHAPTER ||--|| MISSION : "se juega con"
  MISSION }o--|| SITE : "ocurre en"
  MISSION ||--|{ OBJECTIVE : "se aprueba con"
  MISSION ||--o{ HINT : "ofrece"
  OBJECTIVE }o--o| ASHRAE_CLASS : "usa rango de"
  CHAPTER ||--o{ EVIDENCE : "revela"
  EVIDENCE ||--o{ CUSTODY_ENTRY : "cadena de custodia"
  DEDUCTION }o--|{ EVIDENCE : "conecta"
  SAVE_GAME ||--|{ CHAPTER_PROGRESS : "registra"
  CHAPTER_PROGRESS }o--|| CHAPTER : "de"
  SAVE_GAME ||--o{ EVIDENCE : "desbloquea"
  SETTINGS
```

## 2. Infraestructura física (sala, enfriamiento, energía y cableado)

```mermaid
erDiagram
  SITE ||--|{ ROW : "tiene"
  ROW ||--|{ RACK : "contiene"
  ROW ||--|{ FLOOR_TILE : "pasillo frío"
  RACK ||--o{ DEVICE : "aloja"
  RACK ||--o{ BLANKING_PANEL : "cierra huecos"
  DEVICE }o--|| ASHRAE_CLASS : "clase térmica"
  RACK ||--|{ POWER_FEED : "alimentación A y B"
  POWER_FEED }o--|| PDU : "sale de"
  PDU }o--|| UPS : "respaldada por"
  UPS }o--|| ATS : "aguas abajo de"
  ATS }o--|| UTILITY_FEED : "red pública"
  ATS }o--|| GENERATOR : "respaldo"
  RACK ||--o{ PATCH_PANEL : "aloja"
  PATCH_PANEL ||--|{ PORT : "tiene"
  CABLE }o--|| PORT : "extremo A"
  CABLE }o--|| PORT : "extremo B"
  CABLE ||--o{ LINK_TEST : "certificado por"
```

## 3. Red, gestión de servicios, respaldo e incendio

```mermaid
erDiagram
  SWITCH ||--|{ SWITCH_PORT : "tiene"
  SWITCH_PORT }o--o| DEVICE : "conecta"
  SWITCH_PORT }o--|| VLAN : "acceso a"
  VLAN ||--|| SUBNET : "usa"
  MAC_ENTRY }o--|| SWITCH_PORT : "aprendida en"
  MAC_ENTRY }o--|| VLAN : "en"
  TICKET }o--o{ CONFIG_ITEM : "afecta"
  CHANGE }o--o{ CONFIG_ITEM : "modifica"
  TICKET }o--o| CHANGE : "relacionado con"
  LOG_ENTRY }o--|| LOG_SOURCE : "emitida por"
  ACCESS_EVENT }o--|| BADGE : "con tarjeta"
  BACKUP_JOB ||--o{ BACKUP_COPY : "genera"
  BACKUP_COPY }o--|| STORAGE_MEDIA : "guardada en"
  FIRE_ZONE ||--|{ DETECTOR : "vigilada por"
  FIRE_ZONE ||--|| SUPPRESSION_SYSTEM : "protegida por"
  FIRE_ZONE ||--|{ PROTOCOL_STEP : "protocolo"
```

`CONFIG_ITEM` es la vista de "registro de configuración" de cualquier elemento (rack, equipo, puerto, VLAN). El misterio vive en la diferencia entre lo registrado y lo real: el equipo escondido del C7 existe en la simulación pero no en el registro.

## 4. Entidades y campos

Tipos en notación de TypeScript. Las restricciones se implementan con Valibot y se prueban.

### 4.1 Catálogos de normas (`data/standards/`)

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| ASHRAE_CLASS | `id` | `'A1' \| 'A2' \| 'A3' \| 'A4' \| 'H1'` | único | R-T03, R-T04 (F27) |
| ASHRAE_CLASS | `recommendedC` | `{ min: number; max: number }` | min < max | R-T01, R-T04 |
| ASHRAE_CLASS | `allowableC` | `{ min: number; max: number }` | contiene al recomendado | R-T03, R-T04 |
| ASHRAE_CLASS | `derating` | `{ fromAltitudeM: 900; metersPerDegreeC: number }` | metersPerDegreeC > 0 | R-T05 |
| ASHRAE_GENERAL | `deratedPrecedenceAboveM` | `number` | 2400 | R-T05 |
| ASHRAE_GENERAL | `maxAltitudeM` | `number` | 3050 | R-T05 |
| ASHRAE_GENERAL | `maxChangeC` | `{ perHour: 20; per15Min: 5 }` | > 0 | R-T06 |
| ASHRAE_GENERAL | `humidity` | `{ dewPointMinC: -9; dewPointMaxC: 15; rhMaxLowPollutionPct: 70; rhMaxHighPollutionPct: 50 }` | rangos válidos | R-T02 |
| TIA_RATING | `level` | `1 \| 2 \| 3 \| 4` | único | R-I03 (F29) |
| TIA_RATING | `name` | `string` | Básico, Redundante, Mantenible concurrentemente, Tolerante a fallas | R-I03 |
| TIA_SPACE | `id` | `'ER' \| 'MDA' \| 'IDA' \| 'HDA' \| 'ZDA' \| 'EDA'` | único | R-I02, S-02 |
| TIA_SPACE | `minCabinetWidthMm` | `number \| null` | 800 en MDA, IDA y HDA | R-I02 |

### 4.2 Misiones (`data/missions/`)

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| MISSION | `schemaVersion` | `number` | entero ≥ 1 | versionado del contenido |
| MISSION | `id` | `string` | `^ch\d{2}-[a-z0-9-]+$` | — |
| MISSION | `chapter` | `number` | 0 a 8 | F46 |
| MISSION | `site.altitudeM` | `number` | 0 a 3050 | R-T05, S-01 |
| MISSION | `generation` | objeto | rangos min ≤ max para cargas, huecos y temperaturas | semilla (T-01, T-02) |
| MISSION | `objectives[]` | `OBJECTIVE` | al menos uno obligatorio | anti-trampa: se evalúa el estado simulado |
| OBJECTIVE | `kind` | `'allInletsInRange' \| ...` | catálogo cerrado de validadores | R-T01, R-T07 |
| OBJECTIVE | `params` | objeto | según `kind` (por ejemplo `thermalClass: 'A1'`) | — |
| OBJECTIVE | `mandatory` | `boolean` | — | F46 (obligatorios y opcionales) |
| HINT | `level` | `1 \| 2 \| 3` | concepto, dónde mirar, paso concreto | F46 |
| HINT | `text` | `string` | 1 a 280 caracteres | — |

### 4.3 Sala y equipos (estado de simulación)

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| SITE | `name` | `string` | "Nodo Tomebamba" (ficticio) | F46 |
| SITE | `altitudeM` | `number` | 2550 | S-01 |
| SITE | `rating` | `TIA_RATING.level` | 1 a 4 | R-I03 |
| RACK | `id` | `string` | `^[A-D]\d{1,2}$` (por ejemplo `C7`) | F46 |
| RACK | `heightU` | `number` | 42 | — |
| RACK | `widthMm` | `number` | ≥ 800 si está en MDA, IDA o HDA | R-I02 |
| DEVICE | `id` | `string` | único | — |
| DEVICE | `kind` | `'server' \| 'switch' \| 'storage' \| 'unknown'` | — | — |
| DEVICE | `positionU` / `heightU` | `number` | dentro del rack, sin solaparse | — |
| DEVICE | `powerW` | `number` | > 0 | capítulo 2 |
| DEVICE | `thermalClass` | `ASHRAE_CLASS.id` | — | R-T03 |
| DEVICE | `mac` | `string` | bit local activo | R-N02 (F39) |
| DEVICE | `registered` | `boolean` | `false` solo para el equipo escondido | misterio |
| FLOOR_TILE | `kind` | `'solid' \| 'perforated'` | perforadas limitadas por misión | capítulo 1 |
| BLANKING_PANEL | `positionU` | `number` | solo en un hueco vacío | capítulo 1 |

### 4.4 Progreso y ajustes (`localStorage`)

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| SAVE_GAME | `saveVersion` | `number` | entero ≥ 1 | migraciones |
| SAVE_GAME | `chapters` | `Record<chapterId, CHAPTER_PROGRESS>` | ids 0 a 8 | — |
| SAVE_GAME | `evidenceUnlocked` | `string[]` | ids de `EVIDENCE` existentes | — |
| SAVE_GAME | `checksum` | `string` | hash del contenido canónico | T-08 |
| CHAPTER_PROGRESS | `status` | `'locked' \| 'available' \| 'completed'` | avance encadenado | F46 |
| CHAPTER_PROGRESS | `seed` | `string` | código de semilla visible | T-01 |
| CHAPTER_PROGRESS | `hintsUsed` | `number` | ≥ 0 | reduce calificación |
| CHAPTER_PROGRESS | `optionalDone` | `string[]` | ids de objetivos opcionales | — |
| SETTINGS | `musicVolume`, `sfxVolume` | `number` | 0 a 1 | — |
| SETTINGS | `voices` | `boolean` | — | — |
| SETTINGS | `textScale` | `1 \| 1.25 \| 1.5` | — | accesibilidad |
| SETTINGS | `reduceMotion` | `boolean` | por defecto según `prefers-reduced-motion` | accesibilidad |

### 4.5 Red, servicios, respaldo y evidencias

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| SUBNET | `cidr` | `string` | dentro de RFC 1918 | R-N01 (F37) |
| VLAN | `id` | `number` | 1 a 4094 | capítulo 4 |
| MAC_ENTRY | `mac`, `port`, `vlan` | `string`, `string`, `number` | MAC con bit local | R-N02 |
| TICKET | `impact`, `urgency` | `1 \| 2 \| 3` | — | S-04 |
| TICKET | `priority` | `1..5` | calculada, nunca guardada a mano | S-04 |
| CHANGE | `approved` | `boolean` | — | R-G01 |
| LOG_ENTRY | `timestamp` | `string` (ISO 8601) | turno 22:00–06:00, hora de Ecuador | capítulo 5 |
| LOG_ENTRY | `clockOffsetS` | `number` | desfase del reloj de la fuente | capítulo 5 (relojes sincronizados) |
| BACKUP_COPY | `media`, `offsite`, `immutable` | `string`, `boolean`, `boolean` | — | R-B01, S-09 |
| BACKUP_JOB | `rpoMin`, `rtoMin` | `number` | > 0 | R-B02 |
| EVIDENCE | `id`, `chapter`, `summary` | `string`, `number`, `string` | — | capítulo 8 |
| CUSTODY_ENTRY | `who`, `when`, `action` | `string`, `string`, `string` | orden cronológico | R-B03 |

## 5. Versionado ("migraciones" sin base de datos)

Flyway y Alembic no aplican porque no hay base de datos. El equivalente es:

- **Contenido**: cada archivo de `data/` lleva `schemaVersion`. Un cambio incompatible sube la versión y las pruebas fallan hasta adaptar el esquema Valibot y los datos.
- **Guardado**: `localStorage` usa la clave `tdn.save` con `saveVersion`. Al cargar se aplican en orden funciones puras `migrate_v1_to_v2`, `migrate_v2_to_v3`… (`src/save/migrations.ts`), cada una con su prueba. Si el guardado no valida o su suma no cuadra, se reinicia solo el capítulo afectado (T-08).
- **Suma de verificación**: hash no criptográfico (cyrb53) del contenido canónico. Funciona también en HTTP de la red local, donde `crypto.subtle` no existe. Disuade ediciones casuales; no es seguridad fuerte y así se documenta.

## 6. Datos de ejemplo y semillas

- **Semilla**: generador pseudoaleatorio determinista (mulberry32) inicializado con un código visible (por ejemplo `C1-7Q4K`). La misma semilla produce exactamente el mismo escenario (T-01) y toda semilla debe producir una misión resoluble (T-02, pruebas por propiedades).
- **Todo ficticio**: personas, empresa y modelos de equipo sin marca (por ejemplo "Servidor S-200", "UPS U-60"). MAC con bit local (R-N02), IP privadas (R-N01), horarios del turno 22:00–06:00.
- **Sin datos personales reales**: ni cédulas, ni RUC, ni correos, ni teléfonos.

## 7. Noche de terror en 3D (prototipo de la Noche "El corte")

```mermaid
erDiagram
  NIGHT ||--|| UPS : "energía del NOC"
  NIGHT ||--|| THREAT : "una amenaza"
  NIGHT ||--|{ NIGHT_ROOM : "salas"
  NIGHT_ROOM ||--o{ THREAT_EDGE : "sale por"
  THREAT_EDGE }o--|| NIGHT_ROOM : "llega a"
  NIGHT_ROOM |o--o| CCTV_CAMERA : "vigilada por"
  NIGHT_ROOM |o--o| NOC_DOOR : "es puerta"
  NIGHT_STATE }o--|| NIGHT : "partida de"
```

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| NIGHT | `startHour`, `hours` | `number` | 0–23 y 1–12 | turno 22:00–06:00 |
| NIGHT | `realSecondsPerGameHour` | `number` | > 0 | ritmo de juego (45 s) |
| UPS | `usableEnergyKWh` | `number` | > 0 | S-12 (didáctico) |
| UPS | `baseLoadKw`, `monitorKw`, `doorKw`, `doorLightKw` | `number` | ≥ 0 | R-3D06 |
| THREAT | `startRoom` | `string` | sala existente | — |
| THREAT | `aggressionByHour` | `number[]` | un valor 0–1 por hora | dificultad creciente |
| THREAT | `moveEverySeconds`, `attackDelaySeconds`, `doorWaitSeconds`, `blackoutAttackSeconds` | `number` | > 0 | tiempos de reacción |
| NIGHT_ROOM | `id`, `label` | `string` | id único `[a-z0-9-]` | — |
| NIGHT_ROOM | `camera` | `string \| null` | `CAM n` | — |
| NIGHT_ROOM | `door` | `'left' \| 'right' \| null` | deben existir ambas puertas | — |
| THREAT_EDGE | `from`, `to`, `weight` | `string`, `string`, `number` | salas existentes; peso ≥ 0 | — |
| NIGHT_STATE | `energyKWh` | `number` | 0 ≤ x ≤ útil | energía = carga × tiempo |
| NIGHT_STATE | `doors`, `lights`, `monitorOpen`, `camera` | estado de la interfaz | — | carga del UPS |
| NIGHT_STATE | `threatRoom`, `threatInRoomSeconds`, `nextMoveAt` | posición y relojes de la amenaza | — | — |
| NIGHT_STATE | `contactSeconds` | `number` | ≥ 0 | tiempo que el jugador lleva en la sala de la amenaza; el ataque cuenta desde el encuentro |
| NIGHT_STATE | `rngState` | `number` | entero de 32 bits | azar guardado en el estado (determinismo) |
| NIGHT_STATE | `status` | `'playing' \| 'won' \| 'lost'` | — | — |

Reglas que verifican las pruebas: la amenaza no se mueve mientras la miras en su cámara; con la puerta cerrada no puede atacar por ese lado; sin batería hay apagón y las cerraduras se liberan (S-11); llegar a las 06:00 gana la noche; la misma semilla con las mismas acciones da el mismo resultado.

Desde el D4 la energía ya no vive en la noche: la carga del NOC (monitor, puertas y luces) se suma al tablero eléctrico de la sección 8.

## 8. Turno de misiones (D3 y D4)

El turno es la columna del juego: una hoja de turno con misiones a horas fijas o disparadas por un incidente. Cada misión se valida con **hechos** del mundo simulado, nunca con respuestas guardadas.

```mermaid
erDiagram
  SHIFT ||--|{ MISSION : "hoja de turno"
  MISSION ||--|{ MISSION_STEP : "pasos en orden"
  MISSION ||--|| MISSION_DEADLINE : "plazo"
  MISSION ||--|{ HINT : "tres pistas"
  MISSION ||--o{ MISTAKE_FEEDBACK : "explica errores"
  MISSION_STEP }o--|| FACT : "revisa"
  SHIFT_STATE }o--|| SHIFT : "partida de"
  SHIFT_STATE ||--|{ MISSION_STATE : "avance"
  SESSION ||--|| SHIFT_STATE : "turno"
  SESSION ||--|| NIGHT_STATE : "amenaza"
  SESSION ||--|| POWER_STATE : "energía"
  SESSION ||--|| BACKUP_STATE : "respaldos"
  SESSION ||--|| ITSM_STATE : "incidentes"
  FACILITY ||--|{ CIRCUIT : "tablero"
  FACILITY ||--|{ BACKUP_JOB : "trabajos"
  FACILITY ||--|| PRIORITY_MATRIX : "impacto × urgencia"
  ITSM_STATE ||--o{ TICKET : "registra"
  FACILITY ||--o{ ACCESS_ENTRY : "bitácora"
```

| Entidad | Campo | Tipo | Restricción | Regla / fuente |
|---|---|---|---|---|
| SHIFT | `startHour`, `hours`, `realSecondsPerGameMinute` | `number` | 0–23, 1–12, > 0 | turno 22:00–06:00; 1,25 s reales por minuto |
| SHIFT | `hintDelayMinutes` | `number` | > 0 | se ofrece pista tras ese tiempo sin avance |
| SHIFT | `dread.riseStart`, `smoothingPerMinute`, `penaltyDecayPerMinute`, `blackoutBonus` | `number` | 0–1 | la tensión sube cuando el plazo se acerca |
| MISSION | `id`, `title`, `kind` | `string`, `'scheduled' \| 'incident'` | id único | — |
| MISSION | `startsAt` | `"HH:MM"` | dentro del turno | agenda |
| MISSION | `trigger` | `'utility-failure'` opcional | — | el incidente que abre la misión |
| MISSION_DEADLINE | `minutes` o `fact` | `number` o hecho conocido | uno de los dos | R-E02: el plazo del corte es la autonomía |
| MISSION_STEP | `fact`, `op`, `value` | hecho, `equals \| gte \| lte`, valor | hecho declarado en `facts.ts` | validación por estado |
| MISSION | `concept`, `briefing`, `debrief`, `expire.consequence` | `string` | no vacío | lo que se aprende y qué pasa si vence |
| MISSION_STATE | `status` | `upcoming \| active \| completed \| failed` | — | — |
| MISSION_STATE | `hintsUsed`, `mistakes` | `number`, `string[]` | ≥ 0 | puntaje = 100 − 15 por pista − 10 por error |
| DIFFICULTY | `deadlineFactor`, `threatFactor`, `hintDelayFactor` | `number` | > 0 | Aprendiz, Operador, Turno real |
| CIRCUIT | `id`, `label`, `kw`, `critical` | `string`, `string`, `number`, `boolean` | kW ≥ 0 | R-E03 |
| POWER_STATE | `utilityOk`, `atsMode`, `generatorOnline`, `energyKWh`, `circuitsOn` | — | `atsMode`: `auto \| manual \| off` | R-E02, R-E04, S-12, S-14 |
| BACKUP_JOB | `id`, `label`, `media`, `offsite`, `okTonight`, `rerunMinutes`, `failure` | `string`, `string`, `disco \| cinta \| nube`, `boolean`, `boolean`, `number`, `string \| null` | — | R-B01 (3-2-1), S-15 |
| BACKUP_STATE | `consoleOpened`, `ok`, `running` | `boolean`, mapa id → `boolean`, mapa id → minutos | — | un reintento tarda `rerunMinutes` |
| PRIORITY_MATRIX | `impact × urgency → priority` | `alto \| medio \| bajo` | 9 combinaciones | S-04 |
| TICKET | `category`, `impact`, `urgency`, `priority`, `scenarioId` | `string` | prioridad calculada, nunca escrita por el jugador | S-04 |
| ITSM_STATE | `accessLogReviewed`, `tickets` | `boolean`, `Ticket[]` | — | bitácora de accesos |
| ACCESS_ENTRY | `time`, `badge`, `holder`, `zone`, `workOrder` | `"HH:MM"`, 4 dígitos, texto, texto, `string | null` | ficticios; solo se muestran los ya ocurridos | S-17; sin orden de trabajo = incidente |
| GAME_TEXTS | `schemaVersion`, `texts`, `captions` | `2`, mapa clave → texto, mapa sala → subtítulo | toda clave declarada en el esquema | textos fuera del código (traducibles) |

Reglas que verifican las pruebas: un buen operador completa las cinco misiones del turno 1 con 100 puntos; si nadie atiende el corte, la batería se agota y hay apagón; desconectar un circuito crítico o apagar el ATS cuenta como error con explicación; Aprendiz da más autonomía que Operador; cada acción solo funciona en su lugar (NOC, pasillo frío o sala eléctrica).

## 9. Plano caminable (rediseño en primera y tercera persona)

El jugador ya no viaja con un temporizador: camina. `src/app/walkable.ts` describe el piso como rectángulos que se tocan en puertas y pasillos; cada rectángulo pertenece a una **zona**, que es el NOC o una sala de la simulación de la amenaza. La escena 3D avisa a la sesión cuando el operador cambia de zona.

| Entidad | Campo | Tipo | Restricción | Regla |
|---|---|---|---|---|
| WALK_AREA | `zone`, `x0`, `x1`, `z0`, `z1` | zona, metros | x0 < x1, z0 < z1 | el orden decide la zona en las uniones (el pasillo frío antes que la sala) |
| WALK_AREA | `door` | `left \| right` opcional | vano de una puerta del NOC | con la puerta cerrada deja de ser caminable |
| PLAYER_STATE | `location`, `seated` | zona, `boolean` | sentado solo en el NOC | monitor, luces y consolas solo sentado; puertas también de pie dentro del NOC |
| WAYPOINT / LINK | puntos y tramos de "Ir a" | metros | cada tramo cabe con un cuerpo de 0,26 m de radio | Dijkstra evita las puertas cerradas |

Reglas que verifican las pruebas: cada punto cae en su zona; el escritorio y los racks no se pisan; una puerta cerrada no se atraviesa; al chocar el operador se desliza por la pared; desde el escritorio hay camino caminable a cada destino y el operador llega sin trabarse; la puerta de vidrio del NOC lleva directo a la sala de cómputo aunque las dos puertas laterales estén cerradas.

## 10. Turno de día, oscuridad y guía

| Entidad | Campo | Tipo | Regla |
|---|---|---|---|
| SHIFT | `startHour` = 8, `dread.urgencyWeight` = 0,6, `penaltyDecayPerMinute` = 0 | número | la urgencia oscurece hasta 60 %; cada tarea vencida deja oscuridad permanente |
| SESSION_STATE | `lossReason` | `threat \| darkness \| null` | con la oscuridad en 0,985 el turno se pierde |
| MISSION_STEP | `target` | `desk \| cold-aisle \| rack-d3 \| electrical-room \| switchboard \| ats` | dónde se hace el paso (baliza y "Llévame") |
| BACKUP_STATE | `linkUp` | `boolean` | sin el cable del rack D3 la copia en la nube no se reintenta |
| PLAYER_STATE | `seated` al empezar | `boolean` = `false` | el turno empieza de pie; sentarse es opcional (E junto a la silla) y W, ↑ o R levantan en cualquier momento |
| SAVE (v2) | `settings.voice` | `boolean` | migración 1 → 2: se agrega activada sin perder el progreso |
| VOICE_LINES | `schemaVersion`, `description`, `lines` | `1`, texto, mapa `"PERSONAJE\|texto"` → `voice/<12 hex>.mp3` | cada línea del guion y de la narración tiene grabación; cada archivo existe en `public/voice` (F58, S-18) |

La amenaza duerme mientras la tensión esté bajo 0,35 (con luz no se mueve ni ataca); un apagón la despierta igual.

## 11. Guion de la campaña (D8)

Cada capítulo es un guion en ink (`story/chapters/chapter-N.ink`) más su ficha en `data/story/chapters.json`. Las etiquetas del guion se validan contra `data/story/tags.json`. Detalle en [guion.md](guion.md).

```mermaid
erDiagram
  CHAPTER ||--|| INK_SCRIPT : "story/chapters/chapter-N.ink"
  CHAPTER ||--|{ MISSION_KNOT : "el juego salta a"
  CHAPTER ||--o{ CLUE : "suma al expediente"
  CLUE }o--|| EVIDENCE_BOARD : "se une en el capítulo 8"
  STORY_TAGS ||--o{ INK_SCRIPT : "valida las etiquetas"
```

| Entidad | Campo | Tipo | Restricción | Regla |
|---|---|---|---|---|
| CHAPTER | `number`, `id`, `title`, `script` | entero 0–8, `chapter-N`, texto, ruta | nueve capítulos en orden, sin huecos | plan D8 a D16 |
| CHAPTER | `learns`, `rules` | textos, ids `R-…` o `S-…` | al menos uno de cada | docs/investigacion.md |
| CHAPTER | `missions` | nombres de nudo | cada uno existe en el guion y empieza con `fondo` y `mecanica` | T-05 |
| CLUE | `id` (en `clues`) | texto | única en toda la campaña; aparece con `# pista:` en su capítulo | T-05 |
| EVIDENCE_BOARD | `# evidencia:` del capítulo 8 | id de pista | usa todas las pistas de los capítulos 0 a 7 y ninguna otra | T-05 |
| STORY_TAGS | `fondo`, `musica`, `voz`, `mecanica`, `entrega` | listas de valores | toda etiqueta del guion usa un valor de su lista | T-05 |
| INK_SCRIPT | `VAR` | texto | valor por defecto en el guion; el juego lo cambia según la semilla | T-01 |

Reglas que verifican las pruebas (T-05): cada guion compila sin advertencias; no hay nudos inalcanzables; todos los caminos terminan probando cada opción; cada pregunta tiene una sola respuesta correcta, cuya posición varía entre preguntas; solo hablan personajes declarados y los textos caben en un celular.

## 12. Capítulos jugables (D9)

| Entidad | Campo | Tipo | Restricción | Regla |
|---|---|---|---|---|
| SHIFT | `id` | `shift-NN \| chapter-N` | la práctica o un capítulo; su primera misión es `handover` | T-05 |
| SHIFT | `idleTimeScale` | número 1–20, opcional | sin tareas en curso el reloj corre esas veces más rápido; los plazos no cambian | — |
| CHAPTER | `events` | nombres de nudo | cada uno es `<misión>_<paso>` o `<misión>_done` de la hoja de turno | T-05 |
| CLUE | `id`, `text` | texto, texto | el texto es lo que se anota en el expediente | — |
| PLAYER_STATE | `registered` | `boolean` | solo se firma en la recepción (garita) | control de acceso |
| FLOOR_PLAN_ZONE | `id`, `label`, `x`, `y`, `width`, `height` | texto, texto, números (viewBox 100 × 64) | cinco zonas en su lugar del Nodo (`data/facility/nodo-tomebamba.json`) | S-02, F68 |
| FLOOR_PLAN_STATE | `opened`, `letters`, `marked` | `boolean`, zona → letra, letra → zona | las letras se barajan con la semilla; una marca equivocada no se guarda y es un error | T-01 |
| FACT | `access.registered`, `map.opened`, `map.correct` | `boolean`, `boolean`, número | los calcula la sesión; las misiones solo los leen | — |
| SAVE (v3) | `settings.shift`, `shifts` (por id de turno), `dossier` (ids de pistas) | texto, mapa, lista | migración 2 → 3: se empieza la campaña por el capítulo 0 sin perder el progreso | T-08 |

Reglas que verifican las pruebas: un buen operador termina los capítulos 0 y 1 con 100 puntos; el libro solo se firma en la garita y el plano solo se usa sentado en el NOC; la misma semilla da las mismas letras del plano; un error se anota en la misión cuyos datos lo explican; sin tareas en curso el reloj corre más rápido y, con una tarea activa, a su ritmo.

## 13. Ejercicios de la campaña (capítulos 2 a 8)

| Entidad | Campo | Tipo | Restricción | Regla |
|---|---|---|---|---|
| EXERCISE | `id`, `place` | texto, `desk \| cold-aisle \| electrical-room \| reception` | se responde solo en ese lugar (sentado en el NOC para `desk`) | — |
| EXERCISE | `title`, `prompt`, `tables` | textos; tablas de hasta 5 columnas y 12 filas | cada fila tiene una celda por columna | datos de la investigación (R-C01 a R-C08) |
| EXERCISE | `options`, `answer` | 2 a 5 opciones, id | la respuesta es una de las opciones; el orden se baraja con la semilla | T-01 |
| EXERCISE | `mistake`, `done` | id, texto | el error tiene explicación en alguna misión de la hoja de turno | — |
| SESSION_STATE | `solved` | lista de ids | un ejercicio resuelto no se vuelve a responder | — |
| FACT | `exercise.<id>` | `boolean` | verdadero cuando el ejercicio está resuelto | — |

Reglas que verifican las pruebas: los nueve capítulos se terminan con 100 puntos jugando solo con las acciones del juego, y si nadie hace nada el turno se pierde; una hoja de turno con un paso que pide un ejercicio inexistente, o con un error sin explicación, se rechaza.
