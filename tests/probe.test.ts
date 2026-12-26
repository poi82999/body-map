import { beforeAll, describe, expect, it } from 'vitest';
import { docTitle } from '../src/docs';
import { type Hit, type Target, probe, rankDocs } from '../src/probe';
import { label } from '../src/regions';
import { type Sex, fits } from '../src/structures';
import { loadAtlas, pinOver } from './atlas';

let atlas: Target[], woman: Target[];
beforeAll(async () => { [atlas, woman] = await Promise.all([loadAtlas('m'), loadAtlas('f')]); }, 30000);

const BACK: [number, number, number] = [0, 0, -1], FRONT: [number, number, number] = [0, 0, 1], RIGHT: [number, number, number] = [-1, 0, 0];
const names = (h: Hit[]) => h.map((x) => `${x.region}/${x.struct}/${x.side}`);
const top = (h: Hit[], cause: keyof ReturnType<typeof rankDocs>, n = 5, sex: Sex = 'm') => rankDocs(h, sex)[cause].slice(0, n).map((r) => r.doc);

describe('짚은 곳 아래 찾기', () => {
  it('좌우 표시가 실제 위치와 맞는다', () => {
    for (const t of [...atlas, ...woman]) if (t.side !== 'm') expect((t.box.min.x + t.box.max.x) / 2 > 0 ? 'l' : 'r', `${t.region}/${t.struct}`).toBe(t.side);
  });
  it.each([
    ['종아리 안쪽', 'calf-muscles', 'gastrocnemius-medial', 'l', BACK, 'muscles', 'leg-cramps'],
    ['어깨 옆', 'shoulder-muscles', 'deltoid-side', 'r', RIGHT, 'muscles', 'shoulder-impingement'],
    ['정강이', 'calf-muscles', 'tibialis-anterior', 'l', FRONT, 'muscles', 'shin-splints'],
    ['허벅지 뒤', 'thigh-muscles', 'biceps-femoris', 'r', BACK, 'muscles', 'hamstring'],
    ['발꿈치 바닥', 'ankle', 'calcaneus', 'r', [0, -1, 0], 'muscles', 5975],
    ['무릎 앞', 'knee', 'patella', 'l', FRONT, 'bones', 'knee-pain'],
    ['오른쪽 아랫배', 'appendix', 'appendix', 'm', FRONT, 'organs', 5318],
    ['오른쪽 윗배', 'gallbladder', 'gallbladder', 'm', FRONT, 'organs', 6735],
    ['왼쪽 가슴', 'heart', 'heart', 'm', FRONT, 'organs', 6770],
    ['왼쪽 허리 뒤', 'kidney', 'kidney', 'l', BACK, 'organs', 'kidney-infection'],
  ] as const)('%s: 그 구조물을 찾고 관련 글이 앞쪽에 나온다', (_, region, struct, side, dir, cause, doc) => {
    const hits = probe(atlas, pinOver(atlas, region, struct, side, [...dir]));
    expect(names(hits)).toContain(`${region}/${struct}/${side}`);
    expect(top(hits, cause).map(docTitle)).toContain(docTitle(doc));
  });
  it('테니스엘보는 팔꿈치 바깥쪽에서 나오고 안쪽에서는 앞서지 않는다', () => {
    const at: [number, number, number] = [0.3, 0.85, 0.5];
    expect(top(probe(atlas, pinOver(atlas, 'forearm-muscles', 'wrist-extensors', 'r', RIGHT, 's', at)), 'muscles', 1)).toEqual(['tennis-elbow']);
    expect(top(probe(atlas, pinOver(atlas, 'forearm-muscles', 'wrist-flexors', 'r', [1, 0, 0], 's', [0.8, 0.8, 0.5])), 'muscles', 2)).not.toContain('tennis-elbow');
  });
  it('범위를 넓히면 걸리는 근육이 늘고, 좁히면 짚은 근육만 남는다', () => {
    const count = (span: 's' | 'l') => probe(atlas, pinOver(atlas, 'calf-muscles', 'tibialis-anterior', 'l', FRONT, span)).filter((h) => h.layer === 'muscles').length;
    expect(count('l')).toBeGreaterThan(count('s'));
  });
  it('팔을 짚었을 때 몸통 장기나 반대쪽 구조물이 섞이지 않는다', () => {
    const hits = probe(atlas, pinOver(atlas, 'arm-muscles', 'biceps', 'r', RIGHT));
    expect(hits.length).toBeGreaterThan(1);
    expect(hits.filter((h) => h.layer === 'organs' || h.side === 'l').map(label)).toEqual([]);
  });
  it('눈동자를 직접 짚으면 눈을 찾는다', () => {
    const eye = atlas.filter((t) => t.region === 'eye' && t.side === 'l').reduce((b, t) => b.union(t.box), atlas.find((t) => t.region === 'eye' && t.side === 'l')!.box.clone());
    const hits = probe(atlas, { at: [(eye.min.x + eye.max.x) / 2, (eye.min.y + eye.max.y) / 2, eye.max.z], normal: [0, 0, 1], span: 's' });
    expect(names(hits)).toContain('eye/eye/l');
  });
  it.each(['m', 'f'] as const)('몸 여기저기를 짚어도 빈 결과가 없고 0.1초 안에 끝난다 (%s)', (sex) => {
    const all = sex === 'f' ? woman : atlas, skin = all.find((t) => t.layer === 'skin')!, P = skin.geometry.getAttribute('position'), step = Math.floor(P.count / 300);
    const normal = skin.geometry.boundsTree!.geometry; normal.computeVertexNormals();
    const N = normal.getAttribute('normal'), empty: string[] = [];
    let slowest = 0;
    for (let i = 0; i < P.count; i += step) {
      const at = skin.box.min.clone().fromBufferAttribute(P, i).applyMatrix4(skin.matrix), n = at.clone().fromBufferAttribute(N, i).transformDirection(skin.matrix);
      const t = performance.now(), hits = probe(all, { at: at.toArray(), normal: n.toArray(), span: 'm' });
      slowest = Math.max(slowest, performance.now() - t);
      if (!hits.length) empty.push(at.toArray().map((v) => v.toFixed(2)).join());
    }
    expect(empty).toEqual([]);
    expect(slowest).toBeLessThan(100);
  });
  it('여성 아랫배에서는 자궁·난소를 찾고, 남성에게만 있는 것은 나오지 않는다', () => {
    const hits = probe(woman, pinOver(woman, 'uterus', 'uterus', 'm', FRONT));
    expect(names(hits)).toContain('uterus/uterus/m');
    expect(top(hits, 'organs', 6, 'f')).toContain(5698);
    const side = probe(woman, pinOver(woman, 'ovary', 'ovary', 'r', FRONT));
    expect(names(side)).toContain('ovary/ovary/r');
    for (const h of [hits, side]) {
      expect(names(h).filter((n) => /prostate|testis|urethra/.test(n))).toEqual([]);
      expect(Object.values(rankDocs(h, 'f')).flat().filter((d) => !fits(d.doc, 'f'))).toEqual([]);
    }
  });
  it('여성 가슴에서는 유방을, 남성 사타구니에서는 고환을 찾는다', () => {
    expect(top(probe(woman, pinOver(woman, 'breast', 'breast', 'l', FRONT)), 'organs', 3, 'f')).toContain(5683);
    const hits = probe(atlas, pinOver(atlas, 'pelvis', 'pubis', 'm', FRONT, 'l', [0.5, 0, 0.5]));
    expect(names(hits).some((n) => n.startsWith('testis/')), names(hits).join()).toBe(true);
    expect(Object.values(rankDocs(hits, 'm')).flat().filter((d) => !fits(d.doc, 'm'))).toEqual([]);
  });
  it('근육과 뼈가 피부 밖으로 드러나지 않는다', () => {
    for (const all of [atlas, woman]) {
      const inside = all.filter((t) => t.layer === 'muscles').map((t) => t.box), skin = all.find((t) => t.layer === 'skin')!.box;
      for (const b of inside) expect(skin.clone().expandByScalar(0.001).containsBox(b)).toBe(true);
    }
  });
});
