import { type Box3, type BufferGeometry, DoubleSide, type Matrix4, Ray, Vector3 } from 'three';
import type { Layer, Selection, Side } from './regions';
import { type Pin, SPANS } from './route';
import { type DocId, MUSCLE_DOCS, SKIN_DOCS, type Sex, fits, structureById } from './structures';

/** 탐색할 조각. geometry에는 boundsTree가 만들어져 있어야 한다. */
export interface Target { layer: Layer | 'skin'; region: string; struct: string; side: Side; geometry: BufferGeometry; matrix: Matrix4; box: Box3 }
/** 짚은 범위 아래에서 찾은 구조물. depth는 피부에서의 평균 깊이(m), cover는 범위 가운데 걸친 비율 */
export interface Hit { layer: Layer; region: string; struct: string; side: Side; depth: number; cover: number }

const SAMPLES = 40, ORGAN_SAMPLES = 120, REACH: Record<Layer, number> = { muscles: 0.09, bones: 0.08, organs: 0.13 }, LIFT = 0.03;
// 장기의 통증은 넓고 흐릿하게 느껴지므로, 짚은 범위가 좁아도 장기는 이만큼 넓게 찾는다.
const ORGAN_RADIUS = 0.05;
// 이 부위를 짚었으면 장기는 찾지 않는다. 겨드랑이처럼 살이 맞닿은 곳에서는 피부만으로 팔과 몸통을 나눌 수 없다.
const LIMBS = new Set('upper-arm elbow forearm wrist hand thigh knee lower-leg ankle foot arm-muscles forearm-muscles hand-muscles thigh-muscles calf-muscles foot-muscles'.split(' '));

/** 월드 좌표의 선을 조각에 쏘아 맞은 거리들을 가까운 순서로 돌려준다. */
function cast(t: Target, origin: Vector3, dir: Vector3, far: number, all: boolean) {
  const inverse = t.matrix.clone().invert(), local = new Ray(origin.clone(), dir.clone()).applyMatrix4(inverse);
  const scale = origin.clone().add(dir).applyMatrix4(inverse).distanceTo(local.origin); // 조각마다 좌표 단위가 다르다
  const tree = t.geometry.boundsTree!, world = (p: Vector3) => p.clone().applyMatrix4(t.matrix).distanceTo(origin);
  if (!all) { const h = tree.raycastFirst(local, DoubleSide, 0, far * scale); return h ? [{ distance: world(h.point), front: true }] : []; }
  return tree.raycast(local, DoubleSide, 0, far * scale).map((h) => ({ distance: world(h.point), front: h.face!.normal.dot(local.direction) < 0 })).sort((a, b) => a.distance - b.distance);
}

/** 짚은 원 안에서 피부 안쪽으로 나란히 선을 쏘아, 지나는 근육·뼈·장기를 얕은 것부터 모은다. */
export function probe(targets: Target[], pin: Pin): Hit[] {
  const inner = targets.filter((t) => t.layer !== 'skin'), radius = SPANS[pin.span];
  const near = sweep(targets, inner.filter((t) => t.layer !== 'organs'), pin, radius, SAMPLES, 0.12);
  const limb = LIMBS.has(mainHit(near)?.region ?? '');
  // 허벅지 안쪽 위를 짚었을 때를 위해 고환만은 팔다리 규칙에서 뺀다. 난소처럼 작은 장기도 걸리게 촘촘히 훑는다.
  const deep = sweep(targets, inner.filter((t) => t.layer === 'organs' && (!limb || t.region === 'testis')), pin, Math.max(radius, ORGAN_RADIUS), ORGAN_SAMPLES, 0.02);
  const hits = [...near, ...deep].sort((x, y) => x.depth - y.depth);
  return hits.length ? hits : closest(inner, pin);
}

/** 손끝처럼 선이 빗나가는 곳에서는 3cm 안에서 가장 가까운 구조물을 고른다. */
function closest(inner: Target[], pin: Pin): Hit[] {
  const at = new Vector3(...pin.at);
  return inner.filter((t) => t.box.distanceToPoint(at) < 0.03).map((t): Hit => {
    const h = t.geometry.boundsTree!.closestPointToPoint(at.clone().applyMatrix4(t.matrix.clone().invert()));
    return { layer: t.layer as Layer, region: t.region, struct: t.struct, side: t.side, depth: h ? h.point.applyMatrix4(t.matrix).distanceTo(at) : Infinity, cover: 1 };
  }).filter((h) => h.depth < 0.03).sort((x, y) => x.depth - y.depth).slice(0, 4);
}

function sweep(targets: Target[], inner: Target[], pin: Pin, radius: number, samples: number, least: number): Hit[] {
  const skin = targets.filter((t) => t.layer === 'skin');
  const at = new Vector3(...pin.at), out = new Vector3(...pin.normal).normalize(), dir = out.clone().negate();
  const u = new Vector3(Math.abs(out.y) < 0.9 ? 0 : 1, Math.abs(out.y) < 0.9 ? 1 : 0, 0).cross(out).normalize(), v = out.clone().cross(u);
  // 몸 가운데에서 벗어난 곳을 짚었으면 반대쪽 구조물은 뺀다.
  const far = at.x > 0.02 ? 'r' : at.x < -0.02 ? 'l' : null;
  const near = inner.filter((t) => t.side !== far && t.box.distanceToPoint(at) < REACH[t.layer as Layer] + radius);
  const found = new Map<Target, number[]>();
  let valid = 0;
  for (let i = 0; i < samples; i++) {
    const r = radius * Math.sqrt(i / samples), a = i * 2.399963;
    const origin = at.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)).addScaledVector(out, LIFT);
    // 피부로 들어가는 곳과 나오는 곳을 찾아, 팔을 지나 몸통까지 가는 일을 막는다.
    const walls = skin.flatMap((s) => cast(s, origin, dir, 0.4, true));
    const enter = walls.filter((w) => w.front && w.distance < LIFT + 0.05).sort((x, y) => Math.abs(x.distance - LIFT) - Math.abs(y.distance - LIFT))[0];
    if (!enter) continue;
    valid++;
    // 겨드랑이처럼 가려진 곳은 나오는 면이 비어 있을 수 있어, 다음 몸으로 들어가는 면도 끝으로 본다.
    const exit = walls.find((w) => w.distance > enter.distance + 0.004)?.distance ?? Infinity;
    const start = origin.clone().addScaledVector(dir, enter.distance), room = exit - enter.distance;
    for (const t of near) {
      // 고환은 매끈하게 고친 피부보다 바깥에 있어 몸 밖에서부터 찾고, 바로 아래에 있는 것으로 본다.
      const outside = t.region === 'testis', [h] = cast(t, outside ? origin.clone().addScaledVector(out, 0.04) : start, dir, outside ? 0.12 : Math.min(REACH[t.layer as Layer], room), false);
      if (h) found.set(t, [...(found.get(t) ?? []), outside ? 0 : h.distance]);
    }
  }
  // 조직(뼈·연골 등)이 나뉜 같은 구조물은 하나로 합친다.
  const hits = new Map<string, Hit>();
  for (const [t, d] of found) {
    const key = `${t.region}/${t.struct}/${t.side}`, depth = d.reduce((s, x) => s + x, 0) / d.length, cover = d.length / valid, old = hits.get(key);
    hits.set(key, old ? { ...old, depth: Math.min(old.depth, depth), cover: Math.max(old.cover, cover) } : { layer: t.layer as Layer, region: t.region, struct: t.struct, side: t.side, depth, cover });
  }
  return [...hits.values()].filter((h) => h.cover >= least);
}

/** 얕고 넓게 걸친 구조물일수록 앞에 온다. 의학적 가능성이 아니라 위치만 본 값이다. 작은 장기가 밀리지 않게 장기는 깊이만 본다. */
export const weight = (h: Hit) => (h.layer === 'organs' ? Math.exp(-h.depth / 0.06) : Math.sqrt(h.cover) * Math.exp(-h.depth / 0.035));

/** 짚은 곳을 대표하는 구조물. 장기는 넓게 찾은 것이라 근육이나 뼈가 있으면 그쪽을 쓴다. */
export function mainHit(hits: Hit[]): Hit | null {
  const near = hits.filter((h) => h.layer !== 'organs');
  return (near.length ? near : hits).reduce<Hit | null>((a, b) => (!a || weight(b) > weight(a) ? b : a), null);
}

export type Cause = Layer | 'skin';
export interface Ranked { doc: DocId; from: Selection[]; score: number }
/** 찾은 구조물의 글을 근육·뼈·장기·피부로 나눠 점수순으로 모은다. 여러 곳에 걸린 글은 점수가 가장 높은 쪽에 한 번만 둔다. */
export function rankDocs(hits: Hit[], sex: Sex): Record<Cause, Ranked[]> {
  const out = new Map<DocId, Ranked & { cause: Cause; top: number }>();
  const add = (cause: Cause, doc: DocId, score: number, from?: Selection) => {
    if (!fits(doc, sex)) return;
    const r = out.get(doc) ?? { doc, from: [], score: 0, top: 0, cause };
    if (score > r.top) { r.top = score; r.cause = cause; }
    r.score = Math.max(r.score, score) + Math.min(r.score, score) * 0.25;
    if (from) r.from.push(from);
    out.set(doc, r);
  };
  for (const h of [...hits].sort((a, b) => weight(b) - weight(a))) {
    const docs = structureById(h.region, h.struct)?.[4] ?? [];
    docs.forEach((d, i) => add(h.layer, d, weight(h) / (1 + i), { region: h.region, side: h.side, struct: h.struct }));
  }
  const muscle = Math.max(0, ...hits.filter((h) => h.layer === 'muscles').map(weight));
  if (muscle) MUSCLE_DOCS.forEach((d, i) => add('muscles', d, muscle * (i ? 0.2 : 0.5)));
  for (const d of SKIN_DOCS) add('skin', d, 1);
  const by: Record<Cause, Ranked[]> = { muscles: [], bones: [], organs: [], skin: [] };
  for (const { cause, doc, from, score } of [...out.values()].sort((a, b) => b.score - a.score)) by[cause].push({ doc, from, score });
  return by;
}
