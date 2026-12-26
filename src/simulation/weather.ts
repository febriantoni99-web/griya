/** Cuaca tropis: musim hujan dan kemarau bergantian, hujan condong turun sore hari. */
import type { WeatherKind } from '../contracts';
import { clamp, type World } from './world';
import { dayOf, hourOf } from './time';

/** panjang satu putaran musim dalam hari game: 14 hari hujan, 14 hari kemarau */
export const SEASON_CYCLE = 28;
/** 0 = puncak kemarau, 1 = puncak musim hujan */
export const wetness = (minutes: number): number => 0.5 + 0.5 * Math.sin((2 * Math.PI * (dayOf(minutes) - 1 + 3)) / SEASON_CYCLE);
export const season = (minutes: number): 'hujan' | 'kemarau' => (wetness(minutes) >= 0.5 ? 'hujan' : 'kemarau');
export const isRain = (k: WeatherKind): boolean => k === 'gerimis' || k === 'hujan' || k === 'badai';

const OFFSET: Record<WeatherKind, number> = { cerah: 1.2, berawan: 0, mendung: -1, gerimis: -2, hujan: -3.2, badai: -4, kabut: -2 };
const RANGE: Record<WeatherKind, [number, number]> = {
  cerah: [0, 0.15], berawan: [0.3, 0.5], mendung: [0.6, 0.85], gerimis: [0.2, 0.4], hujan: [0.55, 0.85], badai: [0.9, 1], kabut: [0.35, 0.7],
};
const LENGTH: Record<WeatherKind, [number, number]> = {
  cerah: [120, 420], berawan: [90, 300], mendung: [40, 150], gerimis: [30, 120], hujan: [40, 180], badai: [30, 75], kabut: [40, 100],
};

export function targetTemperature(minutes: number, kind: WeatherKind): number {
  const h = hourOf(minutes);
  return 27.3 + 4.2 * Math.cos(((h - 14) / 24) * 2 * Math.PI) + OFFSET[kind] + (1 - wetness(minutes)) * 1.6;
}

export function weights(minutes: number, from: WeatherKind): Record<WeatherKind, number> {
  const h = hourOf(minutes), wet = wetness(minutes), sore = h >= 13 && h < 20 ? 1.8 : 0.7;
  const cloudy = from === 'mendung' || isRain(from);
  const w: Record<WeatherKind, number> = {
    cerah: 3.2 - 2.2 * wet, berawan: 2, mendung: 0.4 + 1.6 * wet * sore,
    gerimis: (0.1 + 1.1 * wet) * sore * (cloudy ? 1.6 : 0.6),
    hujan: (0.05 + 1.6 * wet) * sore * (cloudy ? 1.8 : 0.4),
    badai: cloudy ? 0.35 * wet * sore : 0,
    kabut: h >= 3.5 && h < 6.5 ? 0.8 : 0,
  };
  w[from] *= 0.4;
  return w;
}

const between = (r: number, [a, b]: [number, number]) => a + (b - a) * r;

export function updateWeather(w: World, dt: number): void {
  const we = w.state.weather, now = w.state.minutes;
  if (now >= we.until) {
    const table = Object.entries(weights(now, we.kind)) as [WeatherKind, number][];
    let r = w.rand() * table.reduce((s, [, v]) => s + v, 0), next = table[0][0];
    for (const [k, v] of table) { next = k; r -= v; if (r <= 0) break; }
    const before = we.kind;
    we.kind = next;
    we.intensity = between(w.rand(), RANGE[next]);
    we.until = now + Math.round(between(w.rand(), LENGTH[next]));
    if (before !== next) {
      w.emit('weather', { kind: next, intensity: we.intensity });
      if (next === 'badai') w.notify('Badai datang. Sebaiknya tetap di dalam rumah.', 'bad', 'badai', 720);
    }
  }
  we.temperature += (targetTemperature(now, we.kind) - we.temperature) * clamp(dt / 45, 0, 1);
}
