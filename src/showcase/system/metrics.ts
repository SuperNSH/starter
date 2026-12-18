export const HISTORY = 40;

export interface Sample {
  readonly cpu: number;
  readonly memory: number;
  readonly down: number;
  readonly up: number;
}

export interface Metrics {
  readonly step: number;
  readonly live: boolean;
  readonly cpu: readonly number[];
  readonly memory: readonly number[];
  readonly down: readonly number[];
  readonly up: readonly number[];
}

function noise(series: number, step: number): number {
  let t = (Math.imul(series, 0x9e3779b9) + Math.imul(step, 0x85ebca6b) + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
  t = (t ^ (t + Math.imul(t ^ (t >>> 7), t | 61))) >>> 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function latest(series: readonly number[]): number {
  return series.length > 0 ? series[series.length - 1] : 0;
}

export function recordSample(m: Metrics, sample: Sample): Metrics {
  const push = (series: readonly number[], value: number): number[] => {
    const next = [...series, Math.round(value * 10) / 10];
    return next.length > HISTORY ? next.slice(next.length - HISTORY) : next;
  };
  return {
    ...m,
    cpu: push(m.cpu, sample.cpu),
    memory: push(m.memory, sample.memory),
    down: push(m.down, sample.down),
    up: push(m.up, sample.up),
  };
}

export function stepMetrics(m: Metrics): Metrics {
  const n = (m.step + 1) >>> 0;
  const spike = noise(9, n) > 0.9 ? 35 : 0;
  const cpu = clamp(latest(m.cpu) * 0.6 + (8 + 50 * noise(1, n)) * 0.4 + spike, 2, 99);
  const memory = clamp(latest(m.memory) + (noise(2, n) - 0.5) * 4, 35, 85);
  const burst = noise(3, n) > 0.8 ? 1800 : 0;
  const down = Math.round(60 + 500 * noise(4, n) + burst);
  const up = Math.round(10 + 120 * noise(5, n));
  return recordSample({ ...m, step: n }, { cpu, memory, down, up });
}

export function simulatedMetrics(): Metrics {
  let m: Metrics = { step: 0, live: false, cpu: [32], memory: [58], down: [240], up: [40] };
  while (m.cpu.length < HISTORY) m = stepMetrics(m);
  return m;
}

export function liveMetrics(): Metrics {
  return { step: 0, live: true, cpu: [], memory: [], down: [], up: [] };
}

export function rate(kbPerSecond: number): string {
  if (kbPerSecond >= 1000) return `${(kbPerSecond / 1000).toFixed(1)} MB/s`;
  return `${Math.round(kbPerSecond)} KB/s`;
}
