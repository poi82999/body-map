// BodyParts3D 피부를 Z-Anatomy 골격에 맞게 휘어 public/models/skin.glb로 만든다.
// 두 자료는 같은 원본에서 나왔지만 자세와 크기가 조금 달라, 같은 뼈끼리 짝지은 점으로 변형량을 구한다(다조화 스플라인).
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { getBounds } from '@gltf-transform/functions';
import { DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { at, dist, fillHoles, flatten, geo, io, makeWarp, pushOut, writeModel } from './skin-tools.mjs';

const DATA = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST';

async function cached(name, url) {
  if (!existsSync(at(`assets-src/${name}`))) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    await writeFile(at(`assets-src/${name}`), Buffer.from(await res.arrayBuffer()));
  }
  return readFile(at(`assets-src/${name}`));
}

function zipReader(buf) {
  let e = buf.length - 22;
  while (buf.readUInt32LE(e) !== 0x06054b50) e--;
  const files = new Map();
  for (let i = 0, p = buf.readUInt32LE(e + 16); i < buf.readUInt16LE(e + 10); i++) {
    const n = buf.readUInt16LE(p + 28), name = buf.toString('latin1', p + 46, p + 46 + n);
    files.set(name.split('/').pop(), { method: buf.readUInt16LE(p + 10), size: buf.readUInt32LE(p + 20), at: buf.readUInt32LE(p + 42) });
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return (name) => {
    const f = files.get(name), s = f.at + 30 + buf.readUInt16LE(f.at + 26) + buf.readUInt16LE(f.at + 28), d = buf.subarray(s, s + f.size);
    return (f.method ? inflateRawSync(d) : d).toString('latin1');
  };
}

/** OBJ(mm, Z가 위) → m, Y가 위 */
function readObj(text) {
  const pos = [], idx = [];
  for (const l of text.split('\n')) {
    if (l.startsWith('v ')) { const [, x, y, z] = l.trim().split(/\s+/).map(Number); pos.push(x / 1000, z / 1000, -y / 1000); }
    else if (l.startsWith('f ')) { const f = l.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1); for (let i = 2; i < f.length; i++) idx.push(f[0], f[i - 1], f[i]); }
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}

const [zip, parts] = await Promise.all([cached('bodyparts3d.zip', `${DATA}/partof_BP3D_4.0_obj_99.zip`), cached('partof_element_parts.txt', `${DATA}/partof_element_parts.txt`)]);
const read = zipReader(zip), elements = new Map();
for (const l of parts.toString('utf8').split(/\r?\n/).slice(1)) { const [, name, file] = l.split('\t'); if (name) elements.set(name.toLowerCase(), [...(elements.get(name.toLowerCase()) ?? []), file]); }

// 1. 같은 뼈 짝짓기
const ORD = { first: 1, second: 1, third: 1, fourth: 1, fifth: 1, sixth: 1, seventh: 1, eighth: 1, ninth: 1, tenth: 1, eleventh: 1, twelfth: 1 };
const NUM = Object.keys(ORD);
function bpName(za) {
  const m = /^(.*)\.([lr])$/.exec(za), side = m ? (m[2] === 'l' ? 'left ' : 'right ') : '', n = (m ? m[1] : za).toLowerCase();
  const v = /^vertebra ([ctl])(\d+)$/.exec(n);
  if (v) return `${NUM[v[2] - 1]} ${{ c: 'cervical', t: 'thoracic', l: 'lumbar' }[v[1]]} vertebra`;
  if (/^atlas/.test(n)) return 'atlas';
  if (/^axis/.test(n)) return 'axis';
  const rib = /^(\w+) rib$/.exec(n), mt = /^(\w+) (metacarpal|metatarsal) bone$/.exec(n);
  if (rib || mt) return n.replace(/^(\w+) /, `${side}$1 `).replace(/^(left|right) (\w+) (.*)$/, '$1 $2 $3');
  return side + n;
}
const skeletal = await io.read(fileURLToPath(at('assets-src/skeletal.glb'))), from = [], to = [];
let pairs = 0;
for (const node of skeletal.getRoot().listNodes()) {
  const za = node.getExtras().za_name;
  if (!node.getMesh() || /phalanx|sesamoid|cells|sinus|cartilage|tooth|premolar|canine|incisor|Hip bone|Sacrum/i.test(za)) continue;
  const files = elements.get(bpName(za)) ?? elements.get(bpName(za).replace(/ bone$/, ''));
  if (!files) continue;
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const f of files) { const { pos } = readObj(read(`${f}.obj`)); for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } }
  const b = getBounds(node), size = (l, h) => h.map((x, i) => x - l[i]), s1 = size(lo, hi), s2 = size(b.min, b.max);
  // 크기가 많이 다르면 서로 다른 구조로 보고 버린다.
  if (s1.some((x, i) => Math.abs(x - s2[i]) > 0.03)) continue;
  pairs++;
  const long = s1.indexOf(Math.max(...s1)), ts = s1[long] > 0.12 ? [0, 0.5, 1] : [0.5];
  for (const t of ts) { const p = [], q = []; for (let k = 0; k < 3; k++) { const u = k === long ? t : 0.5; p.push(lo[k] + s1[k] * u); q.push(b.min[k] + s2[k] * u); } from.push(p); to.push(q); }
}
if (pairs < 60) throw new Error(`짝지은 뼈가 ${pairs}개뿐입니다`);

// 2. 변형 계산
const warp = makeWarp(from, to);

// 3. 피부를 휘고, 바깥 면만 남긴다(원본은 안팎 두 겹)
const skin = { pos: [], idx: [] };
for (const f of elements.get('skin')) { const o = readObj(read(`${f}.obj`)), base = skin.pos.length / 3; for (const v of o.pos) skin.pos.push(v); for (const i of o.idx) skin.idx.push(i + base); }
let pos = Float32Array.from(skin.pos), idx = Uint32Array.from(skin.idx);
for (let i = 0; i < pos.length; i += 3) pos.set(warp([pos[i], pos[i + 1], pos[i + 2]]), i);
{
  // 원본 피부는 안팎 두 겹이 눈·입에서 이어져 있다. 면 앞쪽으로 쏜 선이 몸 밖으로 빠져나가면 바깥 겹이다.
  // 오래 걸리는 판정이라 결과를 assets-src에 남겨 둔다. 이 부분을 고치면 skin-outer.bin을 지우고 다시 만든다.
  const saved = at('assets-src/skin-outer.bin'), ready = existsSync(saved);
  const shell = ready ? null : new MeshBVH(geo(pos, idx), { indirect: true }), r = new Ray(), a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), d = new Vector3();
  const dirs = Array.from({ length: 96 }, (_, i) => { const z = 1 - (2 * i + 1) / 96, w = Math.sqrt(1 - z * z), t = i * 2.399963; return new Vector3(w * Math.cos(t), z, w * Math.sin(t)); });
  const sees = ready ? new Uint8Array(await readFile(saved)) : new Uint8Array(idx.length / 3);
  if (sees.length !== idx.length / 3) throw new Error('skin-outer.bin이 원본과 맞지 않습니다. 지우고 다시 실행하세요');
  for (let t = 0; !ready && t < sees.length; t++) {
    a.fromArray(pos, idx[t * 3] * 3); b.fromArray(pos, idx[t * 3 + 1] * 3); c.fromArray(pos, idx[t * 3 + 2] * 3);
    n.copy(b).sub(a).cross(d.copy(c).sub(a)).normalize();
    r.origin.copy(a).add(b).add(c).divideScalar(3).addScaledVector(n, 1e-4);
    r.direction.copy(n);
    if (!shell.raycastFirst(r, DoubleSide)) { sees[t] = 1; continue; }
    for (const q of dirs) if (q.dot(n) > 0.15) { r.direction.copy(q); if (!shell.raycastFirst(r, DoubleSide)) { sees[t] = 1; break; } }
  }
  if (!ready) await writeFile(saved, sees);
  // 이어진 덩어리 가운데 가장 큰 것만 남긴다
  const parent = Int32Array.from({ length: pos.length / 3 }, (_, i) => i), size = new Map();
  const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  for (let t = 0; t < sees.length; t++) if (sees[t]) { parent[find(idx[t * 3])] = find(idx[t * 3 + 1]); parent[find(idx[t * 3 + 1])] = find(idx[t * 3 + 2]); }
  for (let t = 0; t < sees.length; t++) if (sees[t]) { const k = find(idx[t * 3]); size.set(k, (size.get(k) ?? 0) + 1); }
  const outer = [...size].sort((x, y) => y[1] - x[1])[0][0], before = idx.length / 3;
  idx = idx.filter((_, i) => { const t = (i - (i % 3)) / 3; return sees[t] && find(idx[t * 3]) === outer; });
  const edges = new Map();
  for (let i = 0; i < idx.length; i++) { const u = idx[i], v = idx[i % 3 === 2 ? i - 2 : i + 1], k = u < v ? `${u}_${v}` : `${v}_${u}`; edges.set(k, (edges.get(k) ?? 0) + 1); }
  console.log(`skin: 바깥 겹 ${idx.length / 3}/${before}면, 열린 모서리 ${[...edges.values()].filter((x) => x === 1).length}`);
}

// 4. 성기의 돌출부를 없애고 주변과 이어지는 면으로 바꾼다. 이 자리는 화면에서 모자이크로도 가린다(src/Body.tsx).
// 눈은 장기 모델의 눈이 보이도록 뚫어 두고 목 아래의 구멍만 메운다.
const filled = fillHoles(pos, idx, (x, y) => y < 1.45);
({ pos, idx } = filled);
const cleared = flatten(pos, idx, (x, y, z) => Math.abs(x) < 0.045 && y > 0.735 && y < 0.875 && z > -0.005);
const { moved, worst } = await pushOut(pos, idx);
const size = await writeModel('skin.glb', [{ pos, idx, keep: 0.9, extras: { region: 'skin', struct: 'skin', side: 'm', tissue: 'skin' } }]);
const err = from.map((p, i) => dist(warp(p), to[i]) * 1000).sort((a, b) => a - b);
console.log(`skin: 짝지은 뼈 ${pairs}개, 맞춤 오차 중앙값 ${err[err.length >> 1].toFixed(1)}mm 최대 ${err.at(-1).toFixed(1)}mm, 메운 구멍 ${filled.holes}, 펼친 정점 ${cleared}, 처음 튀어나온 정점 ${moved}/${pos.length / 3} (최대 ${(worst * 1000).toFixed(0)}mm), ${size}`);
