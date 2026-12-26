// Z-Anatomy GLB를 받아 구조물(근육·뼈 하나하나)별로 병합·경량화해 public/models/{bones,organs,muscles}.glb 와 manifest를 만든다.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { RULES, classify, splitSide } from './region-rules.mjs';
import { STRUCTURES, structureOf } from '../src/structures.ts';

const COMMIT = '8ca3b7421bcfbe88b85859eb1983d5cf79f21749';
const BASE = `https://raw.githubusercontent.com/nqwrc/3d-anatomy/${COMMIT}/public/models`;
const root = new URL('..', import.meta.url);
const src = new URL('assets-src/', root);
const out = new URL('public/models/', root);
const EXTRA_LICENSE = `Added in this project (modified: fitted to the skeleton above, simplified, some areas smoothed)

skin.glb
BodyParts3D 4.0, (c) The Database Center for Life Science, CC BY 4.0
https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html

skin-f.glb, organs-f.glb
HuBMAP Human Reference Atlas, 3D Reference Object Library (female skin, pelvis, sternum, manubrium, uterus, ovary, fallopian tube, mammary gland), CC BY 4.0
https://humanatlas.io/3d-reference-library
`;
const RATIO = { skeletal: 0.4, joints: 0.4, nervous: 0.45, cardiovascular: 0.35, visceral: 0.35, lymphatic: 0.6, muscular: 0.2 };

async function download(name) {
  const file = new URL(name, src);
  if (existsSync(file)) return;
  const res = await fetch(`${BASE}/${name}`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const tmp = new URL(`${name}.part`, src);
  await writeFile(tmp, Buffer.from(await res.arrayBuffer()));
  await rename(tmp, file);
}

/** 프리미티브를 월드 좌표로 옮기고 단순화해 {pos, nor, idx}로 돌려준다. */
function bake(prim, m, ratio) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL');
  const n = P.getCount(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = [0, 0, 0];
  const c = (a, b, d, e) => m[a] * m[b] - m[d] * m[e];
  // 노멀은 여인수 행렬로 변환한다. 반사(det<0)이면 부호와 삼각형 방향을 뒤집는다.
  const k = [c(5, 10, 6, 9), c(6, 8, 4, 10), c(4, 9, 5, 8), c(2, 9, 1, 10), c(0, 10, 2, 8), c(1, 8, 0, 9), c(1, 6, 2, 5), c(2, 4, 0, 6), c(0, 5, 1, 4)];
  const flip = m[0] * k[0] + m[1] * k[1] + m[2] * k[2] < 0, s = flip ? -1 : 1;
  for (let i = 0; i < n; i++) {
    P.getElement(i, v);
    for (let r = 0; r < 3; r++) pos[i * 3 + r] = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r];
    N.getElement(i, v);
    const x = s * (k[0] * v[0] + k[3] * v[1] + k[6] * v[2]), y = s * (k[1] * v[0] + k[4] * v[1] + k[7] * v[2]), z = s * (k[2] * v[0] + k[5] * v[1] + k[8] * v[2]);
    const l = Math.hypot(x, y, z) || 1;
    nor.set([x / l, y / l, z / l], i * 3);
  }
  let idx = Uint32Array.from(prim.getIndices().getArray());
  if (flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  if (idx.length > 600) [idx] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor((idx.length * ratio) / 3) * 3, 0.006);
  const [remap, unique] = MeshoptSimplifier.compactMesh(idx);
  const p2 = new Float32Array(unique * 3), n2 = new Float32Array(unique * 3);
  for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) for (let r = 0; r < 3; r++) { p2[remap[i] * 3 + r] = pos[i * 3 + r]; n2[remap[i] * 3 + r] = nor[i * 3 + r]; }
  return { pos: p2, nor: n2, idx };
}

const concat = (parts, key, T) => {
  const a = new T(parts.reduce((s, p) => s + p[key].length, 0));
  let o = 0;
  for (const p of parts) { a.set(p[key], o); o += p[key].length; }
  return a;
};

async function build(layer) {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
  });
  const sources = [...new Set(RULES[layer].map((r) => r[0]))];
  await Promise.all(sources.map((s) => download(`${s}.glb`)));
  const groups = new Map(), unmatched = [], swapped = [], used = new Set();
  for (const source of sources) {
    const doc = await io.read(fileURLToPath(new URL(`${source}.glb`, src)));
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh()) continue;
      let [name, side] = splitSide(node.getExtras().za_name ?? node.getName());
      const rule = classify(layer, source, name);
      if (!rule) { unmatched.push(`${source}: ${name}`); continue; }
      used.add(rule);
      const [, region, tissue] = rule;
      if (!region) continue;
      const pieces = node.getMesh().listPrimitives().map((prim) => bake(prim, node.getWorldMatrix(), RATIO[source]));
      // 원본에 좌우 표시가 뒤바뀐 것이 있다. 몸의 오른쪽은 -x다.
      let x = 0, count = 0;
      for (const p of pieces) for (let i = 0; i < p.pos.length; i += 3) { x += p.pos[i]; count++; }
      if (side !== 'm' && Math.abs(x / count) > 0.02 && (x > 0) !== (side === 'l')) { side = x > 0 ? 'l' : 'r'; swapped.push(`${name} → ${side}`); }
      const struct = structureOf(region, name)?.[0];
      if (!struct) throw new Error(`구조물 표(src/structures.ts)에 없는 이름: ${region}/${name}`);
      const key = `${region}__${struct}__${side}__${tissue}`;
      if (!groups.has(key)) groups.set(key, { region, struct, side, tissue, parts: [], structures: new Set() });
      const g = groups.get(key);
      g.structures.add(name);
      g.parts.push(...pieces);
    }
  }
  if (swapped.length) console.log(`${layer}: 좌우를 바로잡음 ${swapped.join(', ')}`);
  // 가운데 조각이 섞인 구조물(대뇌, 기관지 등)은 좌우로 나누지 않고 하나로 다룬다.
  const middle = new Set([...groups.values()].filter((g) => g.side === 'm').map((g) => `${g.region}/${g.struct}`));
  for (const [key, g] of [...groups]) if (g.side !== 'm' && middle.has(`${g.region}/${g.struct}`)) {
    const to = `${g.region}__${g.struct}__m__${g.tissue}`, into = groups.get(to);
    groups.delete(key);
    if (into) { into.parts.push(...g.parts); g.structures.forEach((n) => into.structures.add(n)); } else groups.set(to, { ...g, side: 'm' });
  }
  const dead = RULES[layer].filter((r) => !used.has(r));
  if (dead.length) throw new Error(`맞는 구조물이 없는 규칙: ${dead.map((r) => `${r[0]}/${r[1]} ${r[3]}`).join('; ')}`);
  if (layer !== 'organs' && unmatched.length) throw new Error(`분류되지 않은 구조물: ${[...new Set(unmatched)].join(', ')}`);

  const built = new Set([...groups.values()].map((g) => `${g.region}/${g.struct}`));
  for (const region of new Set([...groups.values()].map((g) => g.region))) for (const [id] of STRUCTURES[region]) if (!built.has(`${region}/${id}`)) throw new Error(`모델에 없는 구조물: ${region}/${id}`);

  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(layer), manifest = [];
  let total = 0;
  for (const [key, g] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    let base = 0;
    for (const p of g.parts) { for (let i = 0; i < p.idx.length; i++) p.idx[i] += base; base += p.pos.length / 3; }
    const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const idx = concat(g.parts, 'idx', Uint32Array);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', concat(g.parts, 'pos', Float32Array)))
      .setAttribute('NORMAL', acc('VEC3', concat(g.parts, 'nor', Float32Array))).setIndices(acc('SCALAR', idx));
    const { region, struct, side, tissue } = g;
    scene.addChild(doc.createNode(key).setExtras({ region, struct, side, tissue }).setMesh(doc.createMesh(key).addPrimitive(prim)));
    manifest.push({ region, struct, side, tissue, triangles: idx.length / 3, structures: [...g.structures].sort() });
    total += idx.length / 3;
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const file = fileURLToPath(new URL(`${layer}.glb`, out));
  await io.write(file, doc);
  await writeFile(new URL(`${layer}.json`, out), JSON.stringify(manifest, null, 1));
  console.log(`${layer}: 메시 ${groups.size}개, 삼각형 ${total.toLocaleString()}개, ${((await stat(file)).size / 1e6).toFixed(2)} MB`);
}

await mkdir(src, { recursive: true });
await mkdir(out, { recursive: true });
const layer = process.argv[2];
if (layer) await build(layer);
else {
  const run = (l) => new Promise((ok, no) => spawn(process.execPath, [fileURLToPath(import.meta.url), l], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`${l} 실패`)) : ok())));
  await Promise.all([run('bones'), run('organs'), run('muscles')]);
  // 피부는 뼈와 근육 모델에 맞춰 만든다.
  await Promise.all(['build-skin.mjs', 'build-female.mjs'].map((script) => new Promise((ok, no) => spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`${script} 실패`)) : ok())))));
  // 왼쪽·오른쪽이 따로 있는 구조물 목록. 좌우 선택 단추를 보일지 정하는 데 쓴다.
  const all = (await Promise.all(['bones', 'organs', 'muscles', 'organs-f'].map(async (l) => JSON.parse(await readFile(new URL(`${l}.json`, out), 'utf8'))))).flat();
  await writeFile(new URL('src/data/paired.json', root), JSON.stringify([...new Set(all.filter((m) => m.side === 'l').map((m) => `${m.region}/${m.struct}`))].sort(), null, 1));
  await writeFile(new URL('LICENSE.txt', out), `${(await (await fetch(`${BASE}/License.txt`)).text()).trimEnd()}

${EXTRA_LICENSE}`);
}
