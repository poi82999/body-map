// Human Reference Atlas 여성 자료(CC BY 4.0)를 지금 뼈대에 맞춰 public/models/{skin-f,organs-f}.glb로 만든다.
// 뼈와 근육은 남성 모델을 함께 쓰므로 피부는 그 뼈대에 입힌 모습이다. 체형과 비율이 실제 여성 골격과 다르다.
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getBounds } from '@gltf-transform/functions';
import { Vector3 } from 'three';
import { at, io, makeWarp, pushOut, weld, worldMesh, writeModel } from './skin-tools.mjs';

const BASE = 'https://cdn.humanatlas.io/digital-objects/ref-organ';
const FILES = {
  skin: 'skin-female/v1.5/assets/3d-vh-f-skin.glb', pelvis: 'pelvis-female/v1.3/assets/3d-vh-f-pelvis.glb', sternum: 'sternum-female/v1.0/assets/3d-vh-f-sternum.glb', manubrium: 'manubrium-female/v1.0/assets/3d-vh-f-manubrium.glb',
  uterus: 'uterus-female/v1.2/assets/3d-vh-f-uterus.glb', ovaryL: 'ovary-female-left/v1.3/assets/3d-vh-f-ovary-l.glb', ovaryR: 'ovary-female-right/v1.3/assets/3d-vh-f-ovary-r.glb',
  tubeL: 'fallopian-tube-female-left/v1.2/assets/3d-vh-f-fallopian-tube-l.glb', tubeR: 'fallopian-tube-female-right/v1.2/assets/3d-vh-f-fallopian-tube-r.glb',
  breastL: 'mammary-gland-female-left/v1.1/assets/3d-vh-f-mammary-gland-l.glb', breastR: 'mammary-gland-female-right/v1.1/assets/3d-vh-f-mammary-gland-r.glb',
};
const read = async (key) => {
  const path = at(`assets-src/${FILES[key].split('/').pop()}`);
  for (let tries = 1; !existsSync(path); tries++) {
    try {
      const res = await fetch(`${BASE}/${FILES[key]}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await writeFile(path, Buffer.from(await res.arrayBuffer()));
    } catch (e) { if (tries === 3) throw new Error(`${key}: ${e.message}`); }
  }
  return (await io.read(fileURLToPath(path))).getRoot().listNodes().filter((n) => n.getMesh());
};
const box = (nodes) => nodes.map((n) => getBounds(n)).reduce((a, b) => ({ min: a.min.map((v, i) => Math.min(v, b.min[i])), max: a.max.map((v, i) => Math.max(v, b.max[i])) }));

const names = Object.keys(FILES), src = Object.fromEntries(await Promise.all(names.map(async (k) => [k, await read(k)])));
const za = new Map((await io.read(fileURLToPath(at('assets-src/skeletal.glb')))).getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getExtras().za_name, n]));

// 1. 짝지은 점: 골반과 복장뼈는 뼈끼리, 팔다리와 머리는 두 피부에서 잰 관절·끝점끼리 맞춘다.
const from = [], to = [];
const pair = (a, b) => { from.push(a); to.push(b); };
const boxes = (f, z, ks = [0, 0.5, 1]) => { const p = box(f), q = box(z), mix = (b, t) => b.min.map((v, i) => v + (b.max[i] - v) * t[i]); for (const x of ks) for (const y of ks) for (const w of ks) if ([x, y, w].filter((t) => t === 0.5).length >= 1) pair(mix(p, [x, y, w]), mix(q, [x, y, w])); };
const female = (re) => src.pelvis.filter((n) => re.test(n.getName()));
boxes(female(/(ilium|ischium|pubis).*_L$/), [za.get('Hip bone.l')]);
boxes(female(/(ilium|ischium|pubis).*_R$/), [za.get('Hip bone.r')]);
boxes(female(/sacrum/), [za.get('Sacrum')]);
boxes(src.sternum, [za.get('Body of sternum')], [0, 0.5, 1]);
boxes(src.manubrium, [za.get('Manubrium of sternum')], [0, 0.5, 1]);

const MID = -0.0075; // 여성 자료의 몸 가운데 x
for (const s of [1, -1]) {
  const F = (x, y, z) => [MID + s * (x - MID), y, z], Z = (x, y, z) => [s * x, y, z];
  // 마디를 따라 고리 모양으로 점을 두어, 팔이 벌어진 각도까지 함께 돌아가게 한다.
  const limb = (a, b, c, d, r, ts, grow = 1) => {
    const axis = (p, q) => new Vector3(...q).sub(new Vector3(...p)).normalize();
    const frame = (p, q) => { const y = axis(p, q), x = new Vector3().crossVectors(y, new Vector3(0, 0, 1)).normalize(); return [x, new Vector3().crossVectors(x, y)]; };
    const [fx, fz] = frame(a, b), [zx, zz] = frame(c, d);
    for (const t of ts) {
      const p = new Vector3(...a).lerp(new Vector3(...b), t), q = new Vector3(...c).lerp(new Vector3(...d), t);
      for (let k = 0; k < 4; k++) { const u = Math.cos((k * Math.PI) / 2) * r, w = Math.sin((k * Math.PI) / 2) * r; pair(p.clone().addScaledVector(fx, u).addScaledVector(fz, w).toArray(), q.clone().addScaledVector(zx, u * grow).addScaledVector(zz, w * grow).toArray()); }
    }
  };
  const fs = F(0.155, 0.53, -0.1), fe = F(0.243, 0.298, -0.072), fw = F(0.349, 0.105, -0.044), zs = Z(0.17, 1.385, -0.03), ze = Z(0.228, 1.098, -0.03), zw = Z(0.2525, 0.862, 0.016);
  limb(fs, fe, zs, ze, 0.04, [0, 0.35, 0.7, 1]);
  limb(fe, fw, ze, zw, 0.03, [0.25, 0.5, 0.75, 1]);
  // 손: 손가락 끝과 뿌리
  for (const [f, z] of [
    [[0.474, -0.013, 0.006], [0.3165, 0.702, 0.09]], [[0.446, -0.05, 0.003], [0.286, 0.691, 0.099]], [[0.414, -0.063, -0.002], [0.258, 0.703, 0.099]], [[0.381, -0.042, -0.008], [0.229, 0.716, 0.086]], [[0.458, 0.07, 0.023], [0.333, 0.76, 0.074]],
    [[0.4265, 0.0155, -0.027], [0.3067, 0.7656, 0.045]], [[0.413, -0.0055, -0.028], [0.282, 0.762, 0.043]], [[0.3975, -0.0105, -0.028], [0.257, 0.763, 0.04]], [[0.381, -0.008, -0.027], [0.236, 0.767, 0.036]], [[0.414, 0.076, -0.005], [0.3176, 0.822, 0.05]],
  ]) pair(F(...f), Z(...z));
  // 다리: 두 피부의 단면 가운데(허벅지, 무릎, 장딴지, 발목)
  const leg = [[F(0.101, -0.133, -0.062), Z(0.086, 0.7, -0.0125)], [F(0.107, -0.373, -0.0665), Z(0.082, 0.445, -0.034)], [F(0.119, -0.493, -0.1), Z(0.0825, 0.316, -0.056)], [F(0.1265, -0.673, -0.099), Z(0.0765, 0.123, -0.047)]];
  leg.slice(1).forEach(([f, z], k) => limb(leg[k][0], f, leg[k][1], z, 0.05, k ? [0.5, 1] : [0, 0.5, 1], 1.1));
  // 발: 발꿈치, 발끝, 앞볼의 안쪽과 바깥쪽
  for (const [f, z] of [[[0.127, -0.783, -0.163], [0.08, 0.012, -0.105]], [[0.124, -0.775, 0.104], [0.1, 0.012, 0.142]], [[0.095, -0.783, 0.04], [0.058, 0.012, 0.075]], [[0.176, -0.785, 0.02], [0.146, 0.01, 0.05]]]) pair(F(...f), Z(...z));
  pair(F(0.084, 0.756, -0.0735), Z(0.083, 1.632, -0.019));
}
for (const [f, z] of [[[-0.008, 0.865, -0.067], [-0.003, 1.711, -0.011]], [[-0.007, 0.723, 0.067], [-0.002, 1.557, 0.116]], [[-0.005, 0.785, -0.152], [-0.005, 1.618, -0.112]], [[-0.007, 0.64, 0.04], [0, 1.492, 0.088]]]) pair(f, z);
const warp = makeWarp(from, to, 0.02);
const bend = ({ pos, idx }) => { const p = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) p.set(warp([pos[i], pos[i + 1], pos[i + 2]]), i); return { pos: p, idx }; };

// 2. 피부
const skin = bend(weld(worldMesh(src.skin[0])));
const { moved, worst } = await pushOut(skin.pos, skin.idx, { reach: 0.045, blend: 12, passes: 5 });
const skinSize = await writeModel('skin-f.glb', [{ ...skin, keep: 0.4, error: 0.0008, extras: { region: 'skin', struct: 'skin', side: 'm', tissue: 'skin' } }]);

// 3. 여성 장기. 뼈대에 맞춰 같은 방법으로 옮긴다.
const part = (nodes, region, struct, side, tissue, triangles) => {
  const pos = [], idx = [];
  for (const n of nodes) { const m = weld(worldMesh(n)), base = pos.length / 3; for (const v of m.pos) pos.push(v); for (const i of m.idx) idx.push(i + base); }
  return { ...bend({ pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }), keep: Math.min(1, (triangles * 3) / idx.length), error: 0.02, extras: { region, struct, side, tissue } };
};
const gland = (nodes) => nodes.filter((n) => /mammary_lobes|main_lactiferous_ducts/.test(n.getName()));
const parts = [
  part(src.uterus, 'uterus', 'uterus', 'm', 'uterus', 12000),
  part(src.ovaryL, 'ovary', 'ovary', 'l', 'ovary', 1000), part(src.ovaryR, 'ovary', 'ovary', 'r', 'ovary', 1000),
  part(src.tubeL, 'ovary', 'tube', 'l', 'uterus', 5000), part(src.tubeR, 'ovary', 'tube', 'r', 'uterus', 5000),
  part(gland(src.breastL), 'breast', 'breast', 'l', 'breast', 14000), part(gland(src.breastR), 'breast', 'breast', 'r', 'breast', 14000),
];
const organSize = await writeModel('organs-f.glb', parts);
await writeFile(at('public/models/organs-f.json'), JSON.stringify(parts.map(({ extras, idx }) => ({ ...extras, triangles: idx.length / 3, structures: [`HRA ${extras.struct}`] })), null, 1));
const fit = from.map((p, i) => { const q = warp(p); return Math.hypot(...q.map((v, k) => v - to[i][k])) * 1000; }).sort((a, b) => a - b);
console.log(`skin-f: 짝지은 점 ${from.length}개, 오차 중앙값 ${fit[fit.length >> 1].toFixed(1)}mm 최대 ${fit.at(-1).toFixed(1)}mm, 처음 튀어나온 정점 ${moved}/${skin.pos.length / 3} (최대 ${(worst * 1000).toFixed(0)}mm), ${skinSize}`);
console.log(`organs-f: ${organSize}`);
