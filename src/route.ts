import { useMemo, useSyncExternalStore } from 'react';
import { type Selection, type Side, areaById, byId } from './regions';
import { type DocId, type Sex, structureById } from './structures';

/** 아픈 범위. 반지름은 미터 */
export const SPANS = { s: 0.01, m: 0.025, l: 0.05 } as const;
export type Span = keyof typeof SPANS;
/** 몸에서 짚은 점: 위치와 피부가 바라보는 방향 */
export interface Pin { at: [number, number, number]; normal: [number, number, number]; span: Span }

// 화면 상태를 주소(#pin=…&area=…&part=…&doc=…)에 둔다. 뒤로 가기로 이전 화면에 돌아가고 링크로 공유할 수 있다.
export interface Route { sex: Sex; pin: Pin | null; area: string | null; selected: Selection | null; doc: DocId | null }

// 위치는 mm, 방향은 1/100 단위 정수로 적는다: x_y_z_nx_ny_nz_범위
function parsePin(text: string | null): Pin | null {
  const m = /^(-?\d{1,4})_(-?\d{1,4})_(-?\d{1,4})_(-?\d{1,3})_(-?\d{1,3})_(-?\d{1,3})_([sml])$/.exec(text ?? '');
  if (!m) return null;
  const [x, y, z, nx, ny, nz] = m.slice(1, 7).map(Number), length = Math.hypot(nx, ny, nz);
  if (!length) return null;
  return { at: [x / 1000, y / 1000, z / 1000], normal: [nx / length, ny / length, nz / length], span: m[7] as Span };
}
const formatPin = ({ at, normal, span }: Pin) => [...at.map((v) => Math.round(v * 1000)), ...normal.map((v) => Math.round(v * 100)), span].join('_');

export function parseRoute(hash: string): Route {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const area = q.get('area'), [region, side = 'm', struct] = (q.get('part') ?? '').split('.'), doc = q.get('doc');
  const selected: Selection | null = byId.has(region) ? { region, side: (['l', 'r', 'm'].includes(side) ? side : 'm') as Side } : null;
  if (selected && struct && structureById(region, struct)) selected.struct = struct;
  return {
    // 한쪽 성별에만 있는 부위를 가리키는 주소면 그 성별로 연다.
    sex: (selected && byId.get(selected.region)!.sex) ?? (q.get('sex') === 'f' ? 'f' : 'm'),
    pin: parsePin(q.get('pin')),
    area: area && areaById.has(area) ? area : null,
    selected,
    doc: doc && /^[\w-]+$/.test(doc) ? (/^\d+$/.test(doc) ? Number(doc) : doc) : null,
  };
}

export function formatRoute({ sex, pin, area, selected, doc }: Route): string {
  const q = new URLSearchParams();
  if (sex === 'f') q.set('sex', 'f');
  if (pin) q.set('pin', formatPin(pin));
  if (area) q.set('area', area);
  if (selected) q.set('part', [selected.region, selected.side, selected.struct].filter(Boolean).join('.'));
  if (doc) q.set('doc', String(doc));
  return `#${q}`;
}

const subscribe = (f: () => void) => { addEventListener('popstate', f); return () => removeEventListener('popstate', f); };

/** 성별은 따로 바꾸지 않는 한 유지된다. */
export function navigate(route: Partial<Route>, replace = false) {
  const url = formatRoute({ sex: parseRoute(location.hash).sex, pin: null, area: null, selected: null, doc: null, ...route });
  if (url === (location.hash || '#')) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  dispatchEvent(new PopStateEvent('popstate'));
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return useMemo(() => parseRoute(hash), [hash]);
}
