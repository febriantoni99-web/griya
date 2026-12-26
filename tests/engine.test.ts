import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { groundPoint, zoomAt, type OrbitPose } from '../src/engine/cameras';
import { DynamicResolution, FrameTimes, detectQuality } from '../src/engine/quality';
import { SUNRISE, SUNSET, fitShadow, moonDirection, patchShadowChunk, shadowRadius, sunDirection } from '../src/engine/sky';
import { Weather, weatherTarget } from '../src/engine/weather';

const deg = (v: THREE.Vector3) => THREE.MathUtils.radToDeg(Math.asin(v.y));

describe('matahari', () => {
  const v = new THREE.Vector3();
  it('di cakrawala saat terbit dan terbenam, hampir tegak saat siang', () => {
    expect(deg(sunDirection(SUNRISE, v))).toBeCloseTo(0, 5);
    expect(v.x).toBeCloseTo(1, 5);
    expect(deg(sunDirection(SUNSET, v))).toBeCloseTo(0, 5);
    expect(v.x).toBeCloseTo(-1, 5);
    expect(deg(sunDirection((SUNRISE + SUNSET) / 2, v))).toBeGreaterThan(72);
  });
  it('bergerak mulus melewati tengah malam dan selalu berupa vektor satuan', () => {
    const p = sunDirection(0, new THREE.Vector3());
    for (let h = 0.05; h <= 24.001; h += 0.05) {
      sunDirection(h, v);
      expect(v.length()).toBeCloseTo(1, 6);
      expect(v.distanceTo(p)).toBeLessThan(0.02);
      p.copy(v);
    }
  });
  it('bulan berada di atas cakrawala sepanjang malam', () => {
    for (const h of [19, 21, 0, 3, 5]) expect(moonDirection(h, v).y).toBeGreaterThan(0.1);
  });
});

describe('bayangan', () => {
  it('pusat frustum hanya berpindah dalam kelipatan texel', () => {
    const light = new THREE.DirectionalLight();
    const dir = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
    const x = new THREE.Vector3(0, 0, 1).cross(dir).normalize(), y = dir.clone().cross(x);
    const texel = 40 / 2048;
    for (let i = 0; i < 40; i++) {
      fitShadow(light, dir, new THREE.Vector3(i * 0.0137, 0.3, i * 0.0291), 20, 2048);
      for (const axis of [x, y]) {
        const n = light.target.position.dot(axis) / texel;
        expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-3);
      }
    }
  });
  it('radius tidak berganti pada zoom kecil', () => {
    const r = shadowRadius(19, 0);
    expect(r).toBe(20);
    expect(shadowRadius(15, r)).toBe(20);
    expect(shadowRadius(20.5, r)).toBe(28);
    expect(shadowRadius(9, r)).toBe(10);
  });
  it('potongan shader three yang ditambal masih dikenali', () => {
    expect(patchShadowChunk()).toBe(true);
    expect(THREE.ShaderChunk.shadowmap_pars_fragment).toContain('vogelDiskSample( i, 8, phi )');
  });
});

describe('kamera', () => {
  const tmp = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const pose = (): OrbitPose => ({ x: 4, y: 0.3, z: 7, yaw: 0.6, pitch: 0.8, dist: 20 });

  it('groundPoint sama dengan sinar kamera three', () => {
    const p = pose(), cam = new THREE.PerspectiveCamera(42, 1.6, 0.1, 500), cp = Math.cos(p.pitch) * p.dist;
    cam.position.set(p.x + Math.sin(p.yaw) * cp, p.y + Math.sin(p.pitch) * p.dist, p.z + Math.cos(p.yaw) * cp);
    cam.lookAt(p.x, p.y, p.z);
    cam.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0.5, -0.4), cam);
    ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y), a);
    expect(groundPoint(p, 0.5, -0.4, 1.6, false, b).distanceTo(a)).toBeLessThan(1e-3);
  });
  it('zoom menjaga titik di bawah kursor pada kedua proyeksi', () => {
    for (const ortho of [false, true]) {
      const p = pose();
      groundPoint(p, -0.6, 0.2, 1.6, ortho, a);
      zoomAt(p, 0.5, -0.6, 0.2, 1.6, ortho, tmp);
      expect(p.dist).toBeCloseTo(10);
      expect(groundPoint(p, -0.6, 0.2, 1.6, ortho, b).distanceTo(a)).toBeLessThan(1e-6);
    }
  });
});

describe('resolusi dinamis', () => {
  /** GPU semu: biaya sebanding jumlah piksel, layar 60 Hz */
  const run = (d: DynamicResolution, full: number, cpu: number, frames: number, timer = true) => {
    let changes = 0;
    for (let i = 0; i < frames; i++) {
      const gpuMs = full * d.scale * d.scale;
      const frameMs = Math.ceil(Math.max(gpuMs, cpu) / 16.67 - 0.02) * 16.67;
      if (d.push({ frameMs, cpuMs: cpu, gpuMs: timer ? gpuMs : NaN })) changes++;
    }
    return changes;
  };
  it('turun sampai 60 fps lalu diam', () => {
    const d = new DynamicResolution();
    d.reset(0.5);
    run(d, 26, 3, 1200);
    expect(26 * d.scale ** 2).toBeLessThan(16.7);
    expect(run(d, 26, 3, 6000)).toBeLessThanOrEqual(1);
  });
  it('tidak menurunkan resolusi bila CPU penyebabnya', () => {
    const d = new DynamicResolution();
    d.reset(0.5);
    run(d, 6, 30, 2000);
    expect(d.scale).toBe(1);
  });
  it('kembali penuh setelah beban hilang', () => {
    const d = new DynamicResolution();
    d.reset(0.5);
    run(d, 40, 3, 1500);
    expect(d.scale).toBeLessThan(0.75);
    run(d, 5, 3, 12000);
    expect(d.scale).toBe(1);
  });
  it('tanpa pengukur GPU tetap menemukan skala yang cukup', () => {
    const d = new DynamicResolution();
    d.reset(0.5);
    run(d, 24, 3, 3000, false);
    expect(24 * d.scale ** 2).toBeLessThan(16.9);
  });
});

it('persentil dan rata-rata frame', () => {
  const t = new FrameTimes(10);
  for (let i = 0; i < 25; i++) t.push(i < 15 ? 99 : i - 14); // cincin tersisa 1..10
  expect(t.mean()).toBeCloseTo(5.5);
  expect(t.percentile(0.95)).toBe(10);
});

it('deteksi kualitas dari nama GPU', () => {
  expect(detectQuality('ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 (0x00001C8D) Direct3D11 vs_5_0 ps_5_0, D3D11)', { memoryGB: 8, cores: 8 })).toBe('medium');
  expect(detectQuality('ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11)', { memoryGB: 8 })).toBe('low');
  expect(detectQuality('ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11)')).toBe('ultra');
  expect(detectQuality('Google SwiftShader')).toBe('low');
});

it('kilat badai jarang dan naik bertahap, tidak pernah berkedip cepat', () => {
  const w = new Weather();
  w.set('badai', 1);
  const starts: number[] = [];
  let prev = 0;
  for (let i = 0; i < 60 * 300; i++) {
    w.update(1 / 60, i / 60);
    const f = w.state.flash;
    expect(f).toBeLessThanOrEqual(0.8);
    expect(f - prev).toBeLessThan(0.1);
    if (prev < 1e-3 && f > 1e-3) starts.push(i / 60);
    prev = f;
  }
  expect(starts.length).toBeGreaterThan(8);
  for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThan(7.9);
});

it('hujan tidak pernah muncul pada cuaca tanpa hujan, dan intensitas menguatkannya', () => {
  const o = new Float64Array(7);
  for (const k of ['cerah', 'berawan', 'mendung', 'kabut'] as const) expect(weatherTarget(k, 1, o)[5]).toBe(0);
  const weak = weatherTarget('hujan', 0.2, o)[5];
  expect(weatherTarget('hujan', 1, o)[5]).toBeGreaterThan(weak);
});
