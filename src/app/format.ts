const formatters = new Map<number, Intl.NumberFormat>();

/** Número con coma decimal, como se escribe en Ecuador (26,5). */
export function formatNumber(value: number, maxDecimals = 1): string {
  let formatter = formatters.get(maxDecimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('es-EC', {
      maximumFractionDigits: maxDecimals,
      useGrouping: false,
    });
    formatters.set(maxDecimals, formatter);
  }
  return formatter.format(value);
}

/** Reemplaza {clave} por su valor; deja la marca intacta si falta el valor. */
export function fillTemplate(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (mark, key: string) => {
    const value = values[key];
    if (value === undefined) return mark;
    return typeof value === 'number' ? formatNumber(value) : value;
  });
}

/** Minutos de juego como "45 min" o "1 h 05 min"; "—" si no hay plazo. */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—';
  const total = Math.max(0, Math.ceil(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  return `${hours} h ${String(total % 60).padStart(2, '0')} min`;
}

/** Interpola un color hexadecimal a lo largo de una escala de paradas. */
export function colorForTemperature(
  temperatureC: number,
  scale: { readonly min: number; readonly max: number },
  stops: readonly string[],
): number {
  const ratio = Math.min(1, Math.max(0, (temperatureC - scale.min) / (scale.max - scale.min)));
  const position = ratio * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(position));
  const local = position - index;
  const from = Number.parseInt((stops[index] ?? '#000000').slice(1), 16);
  const to = Number.parseInt((stops[index + 1] ?? '#000000').slice(1), 16);
  const channel = (shift: number): number => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * local);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
