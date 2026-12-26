// Mulai dari kota contoh Metropolitan (scripts/build-city-demos.mjs) supaya tidak perlu memainkan 55 hari lebih dulu.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createLeaderBot } from '../src/city/bot';
import { parseCity } from '../src/city/citysave';
import { createCitySim } from '../src/city/sim';
import { SERVICES, ZONES } from '../src/city/types';

const HOURS = 24;

it('permainan akhir: tetap menantang, tanpa gedung kosong di batas penduduk, dan pemain ceroboh bisa pulih', () => {
  const sim = createCitySim(), s = sim.state;
  sim.load(parseCity(JSON.parse(readFileSync('assets/saves/kota-4.json', 'utf8'))));
  const bot = createLeaderBot(sim, 'lokal');
  let abandoned = 0, renewed = 0;
  sim.on((e) => { if (e.type === 'building' && s.stats.population > 5900) { const b = s.buildings.get(e.id); if (b?.abandoned) abandoned++; else if (b?.from && b.progress === 0) renewed++; } });
  const run = (days: number) => { for (let h = 0; h < days * HOURS; h++) { bot.act(); sim.step(12); } };
  run(15);
  const note = () => `era ${s.era}, ${s.stats.population} jiwa, bahagia ${s.stats.happiness}, kas ${Math.round(s.treasury / 1e6)} jt, permintaan ${Object.values(s.stats.demand)}`;
  expect(s.era, note()).toBe(4);
  expect(s.stats.happiness, note()).toBeGreaterThan(62); expect(s.stats.happiness, note()).toBeLessThan(88);
  expect(s.treasury, note()).toBeGreaterThan(0); expect(s.treasury, note()).toBeLessThan(40_000e6);
  if (s.stats.population > 5900) for (const v of Object.values(s.stats.demand)) expect(Math.abs(v), note()).toBeLessThan(25);
  expect(abandoned).toBeLessThan(4);
  expect(renewed).toBeGreaterThan(5);
  // ceroboh: pajak dicekik dan layanan dipangkas
  const good = s.stats.happiness, taxes = { ...s.taxes };
  for (const zone of ZONES) sim.apply({ t: 'tax', zone, value: 24 }, 'lokal');
  for (const service of SERVICES) sim.apply({ t: 'fund', service, value: 50 }, 'lokal');
  sim.step(288 * 6);
  expect(s.stats.happiness, note()).toBeLessThan(good - 20);
  for (const zone of ZONES) sim.apply({ t: 'tax', zone, value: Math.min(9, taxes[zone]) }, 'lokal');
  for (const service of SERVICES) sim.apply({ t: 'fund', service, value: 100 }, 'lokal');
  const low = s.stats.happiness;
  run(10);
  expect(s.stats.happiness, note()).toBeGreaterThan(low + 15);
  expect(s.treasury, note()).toBeGreaterThan(0);
}, 240_000);
