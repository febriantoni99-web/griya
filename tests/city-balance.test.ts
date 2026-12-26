import { describe, expect, it } from 'vitest';
import { createLeaderBot } from '../src/city/bot';
import { modelOf } from '../src/city/catalog';
import { parseCity } from '../src/city/citysave';
import { createCitySim } from '../src/city/sim';
import { ERAS } from '../src/city/types';

const HOURS = 24;

describe('keseimbangan kota', () => {
  it('pemimpin sederhana mencapai Metropolitan dalam 25 sampai 70 hari tanpa bangkrut', () => {
    const sim = createCitySim({ seed: 1, name: 'Uji' }), bot = createLeaderBot(sim, 'lokal'), s = sim.state;
    const reached: number[] = [0], curve: string[] = [];
    let lowest = Infinity, helped = false;
    sim.on((e) => { if (e.type === 'era') reached.push(s.tick / 288); if (e.type === 'news' && e.news.text.includes('mengirim bantuan')) helped = true; });
    for (let h = 0; h < 70 * HOURS && s.era < 4; h++) {
      bot.act();
      sim.step(12);
      lowest = Math.min(lowest, s.treasury);
      if (h % (5 * HOURS) === 5 * HOURS - 1) curve.push(`hari ${(h + 1) / 24}: ${s.stats.population} jiwa, kas ${Math.round(s.treasury / 1e6)} jt, bahagia ${s.stats.happiness}`);
    }
    const note = `${curve.join('\n')}\nera: ${reached.map((d, i) => `${ERAS[i]} ${d.toFixed(1)}`).join(', ')}`;
    expect(s.era, note).toBe(4);
    expect(reached[4], note).toBeGreaterThanOrEqual(25);
    expect(reached[4], note).toBeLessThanOrEqual(70);
    for (let e = 1; e < 5; e++) expect(reached[e] - reached[e - 1], `era ${ERAS[e]} terlalu cepat\n${note}`).toBeGreaterThan(3);
    expect(lowest, note).toBeGreaterThan(-100e6);
    expect(helped).toBe(false);
    expect(s.stats.happiness, note).toBeGreaterThan(50);

    // kota besar benar-benar beragam dan modern
    const kinds = new Set([...s.buildings.values()].map((b) => b.model)), zones = new Set([...s.buildings.values()].map((b) => b.zone));
    expect(kinds.size).toBeGreaterThan(55);
    expect(zones.size).toBe(7);
    const old = [...s.buildings.values()].filter((b) => b.zone === 'rumah' && modelOf(b.model)!.level === 1).length;
    expect(old).toBeLessThan([...s.buildings.values()].filter((b) => b.zone === 'rumah').length * 0.15);
    expect(() => parseCity(JSON.parse(JSON.stringify(sim.serialize())))).not.toThrow();
  }, 240_000);

  it('pemimpin yang diam tidak langsung hancur dan tidak menang', () => {
    const sim = createCitySim({ seed: 1 }), s = sim.state, start = s.stats.population;
    let least = Infinity;
    for (let d = 0; d < 40; d++) { sim.step(288); least = Math.min(least, s.treasury); }
    expect(s.era).toBe(0);
    expect(least).toBeGreaterThan(0);
    expect(s.stats.population).toBeGreaterThan(start * 0.8);
    expect(s.stats.population).toBeLessThan(150);
    expect(s.stats.happiness).toBeGreaterThan(35);
  }, 240_000);
});
