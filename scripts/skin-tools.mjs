// 피부 모델을 만드는 데 함께 쓰는 도구 (build-skin.mjs, build-female.mjs)
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const root = new URL('..', import.meta.url);
export const at = (p) => new URL(p, root);
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

export const geo = (p, ix) => new BufferGeometry().setAttribute('position', new BufferAttribute(p, 3)).setIndex(new BufferAttribute(ix.slice(), 1));

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function solve(A, B) {
  const n = A.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      for (let k = 0; k < 3; k++) B[r][k] -= f * B[c][k];
    }
  }
  for (let r = n - 1; r >= 0; r--) for (let k = 0; k < 3; k++) { let s = B[r][k]; for (let c = r + 1; c < n; c++) s -= A[r][c] * B[c][k]; B[r][k] = s / A[r][r]; }
  return B;
}


/** 짝지은 점(from → to)으로 공간 전체를 부드럽게 휘는 함수를 만든다. φ(r)=r + 아핀 항, 약한 평활화 */
export function makeWarp(from, to, smooth = 0.05) {
  const n = from.length, A = Array.from({ length: n + 4 }, () => new Float64Array(n + 4)), B = Array.from({ length: n + 4 }, () => [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = dist(from[i], from[j]);
    A[i][i] = -smooth;
    [1, ...from[i]].forEach((v, k) => { A[i][n + k] = v; A[n + k][i] = v; });
    B[i] = to[i].map((v, k) => v - from[i][k]);
  }
  const W = solve(A, B);
  return (p) => { const d = [0, 0, 0]; for (let i = 0; i < n; i++) { const r = dist(p, from[i]); for (let k = 0; k < 3; k++) d[k] += W[i][k] * r; } [1, ...p].forEach((v, j) => { for (let k = 0; k < 3; k++) d[k] += W[n + j][k] * v; }); return p.map((v, k) => v + d[k]); };
}

/** 노드의 도형을 월드 좌표 배열로 꺼낸다. */
export function worldMesh(node) {
  const m = node.getWorldMatrix(), P = [], I = [], v = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const A = prim.getAttribute('POSITION'), base = P.length / 3;
    for (let i = 0; i < A.getCount(); i++) { A.getElement(i, v); for (let r = 0; r < 3; r++) P.push(m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]); }
    for (const i of prim.getIndices().getArray()) I.push(i + base);
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I) };
}

let body;
async function innerBody() {
  const inner = [];
  for (const layer of ['muscles', 'bones']) for (const node of (await io.read(fileURLToPath(at(`public/models/${layer}.glb`)))).getRoot().listNodes()) if (node.getMesh()) inner.push(worldMesh(node));
  const ip = new Float32Array(inner.reduce((s, g) => s + g.pos.length, 0)), ii = new Uint32Array(inner.reduce((s, g) => s + g.idx.length, 0));
  let a = 0, b = 0;
  for (const g of inner) { ip.set(g.pos, a); for (let i = 0; i < g.idx.length; i++) ii[b + i] = g.idx[i] + a / 3; a += g.pos.length; b += g.idx.length; }
  return new MeshBVH(geo(ip, ii));
}

/** 근육·뼈가 피부 밖으로 나온 곳은 피부를 바깥으로 민다. blend는 이웃과 섞는 횟수 */
export async function pushOut(pos, idx, { reach = 0.022, blend = 4, passes = 3 } = {}) {
  body ??= await innerBody();
  const ray = new Ray(), GAP = 0.003;
  let moved = 0, worst = 0;
  for (let pass = 0; pass < passes; pass++) {
    const g = geo(pos, idx); g.computeVertexNormals();
    const N = g.getAttribute('normal'), push = new Float32Array(pos.length / 3);
    for (let i = 0; i < push.length; i++) {
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (!(nx || ny || nz)) continue;
      ray.direction.set(nx, ny, nz); ray.origin.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).addScaledVector(ray.direction, -0.001);
      const h = body.raycastFirst(ray, DoubleSide, 0, reach);
      // 맞은 면이 바깥(선과 같은 쪽)을 향할 때만 근육 속에 묻힌 것이다. 마주 보는 면이면 옆에 있는 팔이나 다리다.
      if (h && h.face.normal.dot(ray.direction) > 0) { push[i] = h.distance + GAP; if (!pass) { moved++; worst = Math.max(worst, h.distance); } }
    }
    // 이웃과 섞어 경계가 튀지 않게 한다
    for (let k = 0; k < blend; k++) { const sum = push.slice(), cnt = new Float32Array(push.length).fill(1); for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = idx[t + a], v = idx[t + b]; sum[u] += push[v]; sum[v] += push[u]; cnt[u]++; cnt[v]++; } for (let i = 0; i < push.length; i++) push[i] = Math.max(push[i] * 0.8, sum[i] / cnt[i]); }
    for (let i = 0; i < push.length; i++) if (push[i]) { pos[i * 3] += N.getX(i) * push[i]; pos[i * 3 + 1] += N.getY(i) * push[i]; pos[i * 3 + 2] += N.getZ(i) * push[i]; }
  }
  return { moved, worst };
}

/** 줄이고 압축해 public/models/<file>에 쓴다. parts: [{pos, idx, extras}] */
export async function writeModel(file, parts) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(file), acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buffer);
  let total = 0;
  for (const { pos, idx: full, extras, keep = 1, error = 0.0004 } of parts) {
    const [idx] = MeshoptSimplifier.simplify(full, pos, 3, Math.floor((full.length * keep) / 3) * 3, error);
    const [remap, count] = MeshoptSimplifier.compactMesh(idx), p2 = new Float32Array(count * 3);
    for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) p2.set(pos.subarray(i * 3, i * 3 + 3), remap[i] * 3);
    const g = geo(p2, idx); g.computeVertexNormals();
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', p2)).setAttribute('NORMAL', acc('VEC3', g.getAttribute('normal').array)).setIndices(acc('SCALAR', idx));
    const name = Object.values(extras).join('__');
    scene.addChild(doc.createNode(name).setExtras(extras).setMesh(doc.createMesh(name).addPrimitive(prim)));
    total += idx.length / 3;
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const path = fileURLToPath(at(`public/models/${file}`));
  await io.write(path, doc);
  return `삼각형 ${total.toLocaleString()}, ${((await stat(path)).size / 1e6).toFixed(2)}MB`;
}

/** 원본의 같은 자리에 겹친 정점을 하나로 합친다. */
export function weld({ pos, idx }) {
  const seen = new Map(), map = new Uint32Array(pos.length / 3), out = [];
  for (let i = 0; i < map.length; i++) { const k = [0, 1, 2].map((r) => Math.round(pos[i * 3 + r] * 1e5)).join(); if (!seen.has(k)) { seen.set(k, out.length / 3); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } map[i] = seen.get(k); }
  const ix = []; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [map[idx[t]], map[idx[t + 1]], map[idx[t + 2]]]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
  return { pos: Float32Array.from(out), idx: Uint32Array.from(ix) };
}

/** 고른 정점을 둘레에서 이어지는 매끈한 막으로 바꾼다(라플라스 방정식을 반복해서 푼다). */
export function flatten(pos, idx, inside) {
  const near = new Map();
  for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) for (const [u, v] of [[idx[t + a], idx[t + b]], [idx[t + b], idx[t + a]]]) if (inside(pos[u * 3], pos[u * 3 + 1], pos[u * 3 + 2])) (near.get(u) ?? near.set(u, new Set()).get(u)).add(v);
  const list = [...near].map(([u, s]) => [u, [...s]]);
  for (let k = 0; k < 6000; k++) for (const [u, s] of list) for (let r = 0; r < 3; r++) { let sum = 0; for (const v of s) sum += pos[v * 3 + r]; const o = u * 3 + r; pos[o] += 1.8 * (sum / s.length - pos[o]); }
  return list.length;
}

/** 가려져서 빠진 면 때문에 생긴 작은 구멍을 둘레의 가운데 점으로 메운다. */
export function fillHoles(pos, idx, where) {
  const next = new Map(), edges = new Set();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) edges.add(`${idx[t + k]}_${idx[t + ((k + 1) % 3)]}`);
  for (const e of edges) { const [u, v] = e.split('_'); if (!edges.has(`${v}_${u}`)) next.set(+v, +u); }
  const P = [...pos], I = [...idx];
  let holes = 0;
  while (next.size) {
    const [start] = next.keys(), loop = [];
    for (let v = start; next.has(v); ) { loop.push(v); const w = next.get(v); next.delete(v); v = w; if (v === start) break; }
    const c = [0, 1, 2].map((k) => loop.reduce((sum, v) => sum + pos[v * 3 + k], 0) / loop.length);
    if (loop.length < 3 || !where(...c)) continue;
    const m = P.length / 3; P.push(...c); holes++;
    loop.forEach((v, i) => I.push(v, loop[(i + 1) % loop.length], m));
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I), holes };
}
