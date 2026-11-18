/**
 * Energía del Nodo: red pública, ATS, generador y UPS con circuitos críticos y no críticos.
 * Modelo didáctico: energía consumida = carga × tiempo; autonomía = energía restante ÷ carga.
 * Un sistema de emergencia Tipo 10 (NFPA 110) debe restablecer la energía en 10 segundos;
 * con UPS, el plazo real lo marca su batería (F54).
 */

export type PowerSource = 'utility' | 'battery' | 'generator' | 'none';
/** auto: transfiere solo · manual: queda en la red aunque falte · off: nunca transfiere. */
export type AtsMode = 'auto' | 'manual' | 'off';

export interface PowerCircuit {
  readonly id: string;
  readonly label: string;
  readonly kw: number;
  readonly critical: boolean;
}

export interface PowerParams {
  readonly usableEnergyKWh: number;
  readonly generatorStartMinutes: number;
  readonly rechargeKwPerHour: number;
  readonly initialAtsMode: AtsMode;
  readonly circuits: readonly PowerCircuit[];
}

export interface PowerState {
  readonly utilityOk: boolean;
  readonly atsMode: AtsMode;
  readonly generatorOnline: boolean;
  readonly generatorStartElapsed: number | null;
  readonly energyKWh: number;
  /** Capacidad útil de esta partida (la dificultad Aprendiz la amplía). */
  readonly capacityKWh: number;
  readonly circuitsOn: Readonly<Record<string, boolean>>;
  /** Carga extra del NOC (monitor, puertas, luces), que informa la noche. */
  readonly extraKw: number;
}

export type PowerMistake = 'shed-critical' | 'ats-off';

export interface PowerActionResult {
  readonly state: PowerState;
  readonly mistake: PowerMistake | null;
}

export function createPower(params: PowerParams, energyFactor = 1): PowerState {
  return {
    utilityOk: true,
    atsMode: params.initialAtsMode,
    generatorOnline: false,
    generatorStartElapsed: null,
    energyKWh: params.usableEnergyKWh * energyFactor,
    capacityKWh: params.usableEnergyKWh * energyFactor,
    circuitsOn: Object.fromEntries(params.circuits.map((circuit) => [circuit.id, true])),
    extraKw: 0,
  };
}

export function powerSource(state: PowerState): PowerSource {
  if (state.utilityOk) return 'utility';
  if (state.generatorOnline) return 'generator';
  return state.energyKWh > 0 ? 'battery' : 'none';
}

export function powerLoadKw(state: PowerState, params: PowerParams): number {
  const circuits = params.circuits.reduce(
    (sum, circuit) => (state.circuitsOn[circuit.id] ? sum + circuit.kw : sum),
    0,
  );
  return circuits + state.extraKw;
}

/** Minutos de batería con la carga actual (infinito si no se está usando la batería). */
export function batteryMinutesLeft(state: PowerState, params: PowerParams): number {
  const source = powerSource(state);
  if (source === 'none') return 0;
  if (source !== 'battery') return Number.POSITIVE_INFINITY;
  const load = powerLoadKw(state, params);
  return load > 0 ? (state.energyKWh / load) * 60 : Number.POSITIVE_INFINITY;
}

export function nonCriticalShed(state: PowerState, params: PowerParams): boolean {
  return params.circuits
    .filter((circuit) => !circuit.critical)
    .every((circuit) => !state.circuitsOn[circuit.id]);
}

export function failUtility(state: PowerState): PowerState {
  return { ...state, utilityOk: false };
}

export function setExtraLoad(state: PowerState, kw: number): PowerState {
  return state.extraKw === kw ? state : { ...state, extraKw: Math.max(0, kw) };
}

/**
 * Cambia un interruptor del tablero. Los circuitos críticos tienen un bloqueo "no tocar":
 * intentar bajarlos no hace nada y se registra como error, con su explicación.
 */
export function setCircuit(
  state: PowerState,
  params: PowerParams,
  circuitId: string,
  on: boolean,
): PowerActionResult {
  const circuit = params.circuits.find((candidate) => candidate.id === circuitId);
  if (!circuit) throw new RangeError(`Circuito desconocido: ${circuitId}`);
  if (circuit.critical && !on) return { state, mistake: 'shed-critical' };
  if (state.circuitsOn[circuitId] === on) return { state, mistake: null };
  return {
    state: { ...state, circuitsOn: { ...state.circuitsOn, [circuitId]: on } },
    mistake: null,
  };
}

export function setAtsMode(state: PowerState, mode: AtsMode): PowerActionResult {
  const mistake = mode === 'off' && !state.utilityOk ? 'ats-off' : null;
  return { state: { ...state, atsMode: mode }, mistake };
}

/** Avanza `dtMinutes` minutos de juego. */
export function advancePower(
  state: PowerState,
  params: PowerParams,
  dtMinutes: number,
): PowerState {
  if (dtMinutes <= 0) return state;
  let next = state;
  if (!next.utilityOk && next.atsMode === 'auto' && !next.generatorOnline) {
    const elapsed = (next.generatorStartElapsed ?? 0) + dtMinutes;
    next =
      elapsed >= params.generatorStartMinutes
        ? { ...next, generatorOnline: true, generatorStartElapsed: null }
        : { ...next, generatorStartElapsed: elapsed };
  }
  if (next.atsMode !== 'auto' && next.generatorStartElapsed !== null) {
    next = { ...next, generatorStartElapsed: null };
  }
  const source = powerSource(next);
  if (source === 'battery') {
    const used = (powerLoadKw(next, params) * dtMinutes) / 60;
    return { ...next, energyKWh: Math.max(0, next.energyKWh - used) };
  }
  if (source === 'utility' || source === 'generator') {
    const charged = (params.rechargeKwPerHour * dtMinutes) / 60;
    return { ...next, energyKWh: Math.min(next.capacityKWh, next.energyKWh + charged) };
  }
  return next;
}
