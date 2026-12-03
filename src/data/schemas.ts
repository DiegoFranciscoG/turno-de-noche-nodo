import * as v from 'valibot';

const finite = v.pipe(v.number(), v.finite());
const nonNegative = v.pipe(finite, v.minValue(0));
const positive = v.pipe(finite, v.minValue(0.01));
const nonNegativeInt = v.pipe(v.number(), v.integer(), v.minValue(0));
const positiveInt = v.pipe(v.number(), v.integer(), v.minValue(1));

const RangeCSchema = v.pipe(
  v.object({ min: finite, max: finite }),
  v.check((range) => range.min < range.max, 'min debe ser menor que max'),
);

const CountRangeSchema = v.pipe(
  v.object({ min: nonNegativeInt, max: nonNegativeInt }),
  v.check((range) => range.min <= range.max, 'min no puede ser mayor que max'),
);

export const ThermalClassIdSchema = v.picklist(['A1', 'A2', 'A3', 'A4', 'H1']);

const AshraeClassSchema = v.pipe(
  v.object({
    recommendedC: RangeCSchema,
    allowableC: RangeCSchema,
    deratingMetersPerC: v.pipe(finite, v.minValue(1)),
  }),
  v.check(
    (cls) =>
      cls.allowableC.min <= cls.recommendedC.min && cls.recommendedC.max <= cls.allowableC.max,
    'el rango permitido debe contener al recomendado',
  ),
);

/** Catálogo térmico de ASHRAE TC 9.9 (F27). */
export const AshraeCatalogSchema = v.object({
  schemaVersion: v.literal(1),
  source: v.pipe(v.string(), v.minLength(10)),
  general: v.object({
    deratingStartM: nonNegative,
    deratedPrecedenceAboveM: nonNegative,
    maxAltitudeM: positive,
    maxChangeC: v.object({ perHour: positive, per15Min: positive }),
  }),
  humidity: v.object({
    dewPointMinC: finite,
    dewPointMaxC: finite,
    rhMaxLowPollutionPct: v.pipe(finite, v.minValue(0), v.maxValue(100)),
    rhMaxHighPollutionPct: v.pipe(finite, v.minValue(0), v.maxValue(100)),
    lowPollutionCorrosionAPerMonth: v.object({ silver: positive, copper: positive }),
  }),
  classes: v.object({
    A1: AshraeClassSchema,
    A2: AshraeClassSchema,
    A3: AshraeClassSchema,
    A4: AshraeClassSchema,
    H1: AshraeClassSchema,
  }),
});

const ThermalParamsSchema = v.object({
  supplyAirC: finite,
  stratificationCPerLevel: nonNegative,
  aboveThrowCPerLevel: nonNegative,
  spillThrowLevels: nonNegativeInt,
  tileCapacityKw: positive,
  leakCPerKw: nonNegative,
  leakRiseLevels: nonNegativeInt,
  surfaceSelfHeatingCPerKw: nonNegative,
  sensorResolutionC: positive,
});

const FixedRackSchema = v.object({
  servers: v.array(v.object({ level: nonNegativeInt, powerKw: positive })),
  hidden: v.array(
    v.object({ levels: v.pipe(v.array(nonNegativeInt), v.minLength(1)), powerKw: positive }),
  ),
});

const GenerationSchema = v.object({
  serversPerRack: CountRangeSchema,
  serverPowerKw: v.pipe(
    v.object({ min: positive, max: positive, step: positive }),
    v.check((power) => power.min <= power.max, 'min no puede ser mayor que max'),
  ),
  tallRacks: CountRangeSchema,
  tallFromLevel: positiveInt,
  initiallyBlankedProbability: v.pipe(finite, v.minValue(0), v.maxValue(1)),
  minInitialViolations: positiveInt,
  maxAttempts: positiveInt,
});

const HintSchema = v.object({
  level: v.picklist([1, 2, 3]),
  text: v.pipe(v.string(), v.minLength(1), v.maxLength(280)),
});

function fixedLevelsAreValid(
  levels: number,
  racks: Record<string, v.InferOutput<typeof FixedRackSchema>>,
): boolean {
  return Object.values(racks).every((rack) => {
    const used = [
      ...rack.servers.map((server) => server.level),
      ...rack.hidden.flatMap((device) => device.levels),
    ];
    return used.every((level) => level < levels) && new Set(used).size === used.length;
  });
}

/** Misión de una fila de racks (capítulo 1 en el prototipo). */
export const RowMissionSchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    id: v.pipe(v.string(), v.regex(/^ch\d{2}-[a-z0-9-]+$/)),
    chapter: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8)),
    title: v.pipe(v.string(), v.minLength(1)),
    seedPrefix: v.pipe(v.string(), v.regex(/^C\d$/)),
    site: v.object({
      name: v.pipe(v.string(), v.minLength(1)),
      altitudeM: v.pipe(finite, v.minValue(0), v.maxValue(3050)),
    }),
    objective: v.object({
      kind: v.literal('allRegisteredInletsInRange'),
      thermalClass: ThermalClassIdSchema,
      mandatory: v.boolean(),
    }),
    row: v.object({
      rackIds: v.pipe(v.array(v.pipe(v.string(), v.regex(/^[A-D]\d{1,2}$/))), v.minLength(2)),
      levels: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(42)),
      perforatedTiles: positiveInt,
      fixedRacks: v.record(v.string(), FixedRackSchema),
      generation: GenerationSchema,
      thermal: ThermalParamsSchema,
    }),
    hints: v.pipe(v.array(HintSchema), v.length(3)),
  }),
  v.check(
    (mission) => mission.row.perforatedTiles <= mission.row.rackIds.length,
    'hay más baldosas perforadas que racks',
  ),
  v.check(
    (mission) =>
      Object.keys(mission.row.fixedRacks).every((id) => mission.row.rackIds.includes(id)),
    'un rack fijo no existe en la fila',
  ),
  v.check(
    (mission) => fixedLevelsAreValid(mission.row.levels, mission.row.fixedRacks),
    'los niveles de un rack fijo se salen del rack o se repiten',
  ),
  v.check(
    (mission) => mission.row.generation.tallFromLevel < mission.row.levels,
    'tallFromLevel debe estar dentro del rack',
  ),
);

export type AshraeCatalogData = v.InferOutput<typeof AshraeCatalogSchema>;
export type RowMissionData = v.InferOutput<typeof RowMissionSchema>;

const text = v.pipe(v.string(), v.minLength(1), v.maxLength(400));
/** Textos de la interfaz: las instrucciones de juego son más largas que un parlamento. */
const uiText = v.pipe(v.string(), v.minLength(1), v.maxLength(900));
const hexColor = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i));

export const CharactersSchema = v.object({
  schemaVersion: v.literal(1),
  characters: v.record(
    v.pipe(v.string(), v.regex(/^[A-ZÁÉÍÓÚÑ]+$/)),
    v.object({ name: text, role: text }),
  ),
});

export const ThermalPaletteSchema = v.object({
  schemaVersion: v.literal(1),
  description: text,
  scaleC: RangeCSchema,
  stops: v.pipe(v.array(hexColor), v.minLength(2)),
  outOfRangeOutline: hexColor,
});

export type CharactersData = v.InferOutput<typeof CharactersSchema>;
export type ThermalPaletteData = v.InferOutput<typeof ThermalPaletteSchema>;

const DoorSideSchema = v.picklist(['left', 'right']);

/** Noche de supervivencia del prototipo 3D: salas, cámaras, UPS y amenaza. */
export const NightMissionSchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    id: v.pipe(v.string(), v.regex(/^night-\d{2}$/)),
    title: text,
    seedPrefix: v.pipe(v.string(), v.regex(/^N\d$/)),
    premise: text,
    night: v.object({
      startHour: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(23)),
      hours: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(12)),
      realSecondsPerGameHour: positive,
      noc: v.object({
        monitorKw: nonNegative,
        doorKw: nonNegative,
        doorLightKw: nonNegative,
      }),
      threat: v.object({
        startRoom: v.string(),
        activeFromHour: nonNegativeInt,
        moveEverySeconds: positive,
        aggressionByHour: v.pipe(
          v.array(v.pipe(finite, v.minValue(0), v.maxValue(1))),
          v.minLength(1),
        ),
        attackDelaySeconds: positive,
        doorWaitSeconds: positive,
        blackoutAttackSeconds: positive,
      }),
      rooms: v.pipe(
        v.array(
          v.object({
            id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
            label: text,
            camera: v.nullable(v.pipe(v.string(), v.regex(/^CAM \d$/))),
            door: v.nullable(DoorSideSchema),
          }),
        ),
        v.minLength(3),
      ),
      edges: v.array(v.object({ from: v.string(), to: v.string(), weight: nonNegative })),
    }),
  }),
  v.check(
    (mission) =>
      new Set(mission.night.rooms.map((room) => room.id)).size === mission.night.rooms.length,
    'hay salas repetidas',
  ),
  v.check((mission) => {
    const ids = new Set(mission.night.rooms.map((room) => room.id));
    return (
      ids.has(mission.night.threat.startRoom) &&
      mission.night.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to))
    );
  }, 'una conexión o la sala inicial apuntan a una sala inexistente'),
  v.check(
    (mission) =>
      ['left', 'right'].every((side) => mission.night.rooms.some((room) => room.door === side)),
    'faltan las puertas izquierda y derecha',
  ),
  v.check(
    (mission) => mission.night.threat.aggressionByHour.length === mission.night.hours,
    'aggressionByHour necesita un valor por hora de la noche',
  ),
);

export type NightMissionData = v.InferOutput<typeof NightMissionSchema>;

/** Textos del juego: si falta una clave, las pruebas y la carga fallan. */
export const NightTextsSchema = v.object({
  schemaVersion: v.literal(2),
  texts: v.object({
    title: uiText,
    subtitle: uiText,
    warning: uiText,
    start: uiText,
    difficultyTitle: uiText,
    menuChapters: uiText,
    chaptersTitle: uiText,
    chapterLabel: uiText,
    chapterSoon: uiText,
    difficultyAprendiz: uiText,
    difficultyAprendizText: uiText,
    difficultyOperador: uiText,
    difficultyOperadorText: uiText,
    difficultyTurnoReal: uiText,
    difficultyTurnoRealText: uiText,
    bestScore: uiText,
    settingScares: uiText,
    settingMotion: uiText,
    settingSound: uiText,
    controlsTitle: uiText,
    controlsText: uiText,
    learnTitle: uiText,
    learnText: uiText,
    disclaimer: uiText,
    skip: uiText,
    opening1: uiText,
    opening2: uiText,
    opening3: uiText,
    locationNoc: uiText,
    locationColdAisle: uiText,
    locationElectrical: uiText,
    powerUtility: uiText,
    powerBattery: uiText,
    powerGenerator: uiText,
    powerNone: uiText,
    battery: uiText,
    load: uiText,
    autonomy: uiText,
    autonomyNone: uiText,
    tensionLabel: uiText,
    agendaToggle: uiText,
    statusUpcoming: uiText,
    statusActive: uiText,
    statusCompleted: uiText,
    statusFailed: uiText,
    timeLeft: uiText,
    timeLeftBattery: uiText,
    noMission: uiText,
    nextMission: uiText,
    briefing: uiText,
    hintAsk: uiText,
    hintReady: uiText,
    hintNone: uiText,
    toastStarted: uiText,
    toastCompleted: uiText,
    toastFailed: uiText,
    toastMistake: uiText,
    doorLeft: uiText,
    doorRight: uiText,
    lightLeft: uiText,
    lightRight: uiText,
    monitor: uiText,
    camerasNav: uiText,
    recording: uiText,
    upsBeep: uiText,
    blackout: uiText,
    wonTitle: uiText,
    wonText: uiText,
    lostTitle: uiText,
    lostText: uiText,
    reportTitle: uiText,
    reportScore: uiText,
    reportBest: uiText,
    reportMissionScore: uiText,
    sideLeft: uiText,
    sideRight: uiText,
    retry: uiText,
    replay: uiText,
    seedLabel: uiText,
    dialogueContinue: uiText,
    navTitle: uiText,
    coldTitle: uiText,
    thermalMeasure: uiText,
    thermalHint: uiText,
    thermalRange: uiText,
    thermalStatus: uiText,
    tilesUsed: uiText,
    tilePerforated: uiText,
    tileSolid: uiText,
    tileLabel: uiText,
    slotServer: uiText,
    slotPanel: uiText,
    slotOpen: uiText,
    slotBlanked: uiText,
    slotLabel: uiText,
    slotHot: uiText,
    electricalTitle: uiText,
    circuitCritical: uiText,
    circuitOn: uiText,
    circuitOff: uiText,
    atsTitle: uiText,
    atsAuto: uiText,
    atsManual: uiText,
    atsOff: uiText,
    generatorIdle: uiText,
    generatorStarting: uiText,
    generatorOnline: uiText,
    tabCameras: uiText,
    tabBackups: uiText,
    tabAccess: uiText,
    tabTicket: uiText,
    backupRule: uiText,
    backupMet: uiText,
    backupNotMet: uiText,
    jobOk: uiText,
    jobFailed: uiText,
    jobRunning: uiText,
    jobRerun: uiText,
    offsiteYes: uiText,
    offsiteNo: uiText,
    accessEmpty: uiText,
    accessNoOrder: uiText,
    accessReview: uiText,
    accessReviewed: uiText,
    ticketCategory: uiText,
    ticketImpact: uiText,
    ticketUrgency: uiText,
    ticketSubmit: uiText,
    ticketMatrix: uiText,
    ticketFiled: uiText,
    levelAlto: uiText,
    levelMedio: uiText,
    levelBajo: uiText,
    categoryAccesoFisico: uiText,
    categoryEnergia: uiText,
    categoryEnfriamiento: uiText,
    categoryRed: uiText,
    categoryRespaldo: uiText,
    threatHereTitle: uiText,
    threatHereText: uiText,
    lostAwayText: uiText,
    bootKicker: uiText,
    bootContinue: uiText,
    menuKicker: uiText,
    menuDifficulty: uiText,
    menuSettings: uiText,
    menuHowto: uiText,
    menuCredits: uiText,
    menuLabel: uiText,
    settingsTitle: uiText,
    creditsTitle: uiText,
    creditsText: uiText,
    difficultyCurrent: uiText,
    locationLeftDoor: uiText,
    locationRightDoor: uiText,
    locationServiceCorridor: uiText,
    locationReception: uiText,
    locationRowC: uiText,
    cameraFirst: uiText,
    cameraThird: uiText,
    standUp: uiText,
    useKey: uiText,
    useLabel: uiText,
    focusSit: uiText,
    focusDoorClose: uiText,
    focusDoorOpen: uiText,
    focusMeasure: uiText,
    focusTile: uiText,
    focusSlot: uiText,
    focusCircuit: uiText,
    focusAts: uiText,
    blockedTitle: uiText,
    blockedText: uiText,
    slotShortServer: uiText,
    slotShortOpen: uiText,
    slotShortPanel: uiText,
    tileShortPerforated: uiText,
    tileShortSolid: uiText,
    lightFull: uiText,
    lightLow: uiText,
    lightWeak: uiText,
    lightGone: uiText,
    tasksLabel: uiText,
    objective: uiText,
    guide: uiText,
    guideKey: uiText,
    stepsProgress: uiText,
    lostDarkTitle: uiText,
    lostDarkText: uiText,
    briefingTitle: uiText,
    briefingText1: uiText,
    briefingText2: uiText,
    briefingText3: uiText,
    briefingControls: uiText,
    briefingStart: uiText,
    settingVoice: uiText,
    focusCable: uiText,
    focusLogbook: uiText,
    focusLogbookDone: uiText,
    receptionTitle: uiText,
    logbookSign: uiText,
    logbookSigned: uiText,
    tabPlan: uiText,
    tabTasks: uiText,
    exercisesTitle: uiText,
    planHelp: uiText,
    planLabel: uiText,
    planLetter: uiText,
    planChoose: uiText,
    planProgress: uiText,
    clueNoted: uiText,
    clockFast: uiText,
    darknessWarning: uiText,
    voiceCompleted: uiText,
    voiceFailed: uiText,
  }),
  captions: v.record(v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)), text),
});

export const NightSfxSchema = v.object({
  schemaVersion: v.literal(1),
  description: text,
  masterVolume: v.pipe(finite, v.minValue(0), v.maxValue(1)),
  humHz: v.picklist([50, 60]),
  sounds: v.object({
    door: v.array(finite),
    light: v.array(finite),
    static: v.array(finite),
    step: v.array(finite),
    scare: v.array(finite),
    dawn: v.array(finite),
    blackout: v.array(finite),
    chime: v.array(finite),
    ring: v.array(finite),
    success: v.array(finite),
    fail: v.array(finite),
    footstep: v.array(finite),
    click: v.array(finite),
    breaker: v.array(finite),
    switch: v.array(finite),
    panel: v.array(finite),
    tile: v.array(finite),
    cable: v.array(finite),
    measure: v.array(finite),
    warning: v.array(finite),
  }),
});

/** Grabaciones de voz: "PERSONAJE|texto" → archivo en public/voice (generadas con Kokoro). */
export const VoiceLinesSchema = v.object({
  schemaVersion: v.literal(1),
  description: uiText,
  lines: v.record(uiText, v.pipe(v.string(), v.regex(/^voice\/[a-f0-9]{12}\.mp3$/))),
});

export type NightTextsData = v.InferOutput<typeof NightTextsSchema>;
export type NightTextKey = keyof NightTextsData['texts'];
export type NightSfxData = v.InferOutput<typeof NightSfxSchema>;
