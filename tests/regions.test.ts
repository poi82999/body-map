import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_DOCS, docTitle, searchDocs } from '../src/docs';
import { AREAS, GUIDES, REGIONS, articlesFor, byId, existsIn, hasSides, label, parsePart, search, searchStructures } from '../src/regions';
import { formatRoute, parseRoute } from '../src/route';
import { STRUCTURES } from '../src/structures';
import { splitSide } from '../scripts/region-rules.mjs';

type Entry = { region: string; struct: string; side: string; triangles: number; structures: string[] };
const load = (l: string): Entry[] => JSON.parse(readFileSync(`public/models/${l}.json`, 'utf8'));
const manifest = { bones: load('bones'), organs: [...load('organs'), ...load('organs-f')], muscles: load('muscles') };

describe('부위와 3D 모델 연결', () => {
  it.each(['bones', 'organs', 'muscles'] as const)('%s: 목록과 모델의 부위가 정확히 일치한다', (layer) => {
    expect(new Set(manifest[layer].map((m) => m.region))).toEqual(new Set(REGIONS.filter((r) => r.layer === layer).map((r) => r.id)));
  });
  it('구조물 표와 모델이 빠짐없이 일치한다', () => {
    const built = new Set(Object.values(manifest).flat().map((m) => `${m.region}/${m.struct}`));
    expect(built).toEqual(new Set(Object.entries(STRUCTURES).flatMap(([r, rows]) => rows.map((s) => `${r}/${s[0]}`))));
  });
  it('좌우가 있는 부위는 양쪽 모두 있다', () => {
    const all = Object.values(manifest).flat();
    for (const { region } of all.filter((m) => m.side === 'l')) expect(all.some((m) => m.region === region && m.side === 'r'), region).toBe(true);
  });
  it('헷갈리기 쉬운 구조물이 맞는 부위에 있다', () => {
    const where = (s: string) => [...new Set(manifest.bones.filter((m) => m.structures.includes(s)).map((m) => m.region))];
    expect(where('Medial meniscus')).toEqual(['knee']);
    expect(where('Intervertebral disc L5-S1')).toEqual(['lumbar-spine']);
    expect(where('Ulnar collateral ligament')).toEqual(['elbow']);
    expect(where('Ulnar collateral ligament of wrist joint')).toEqual(['wrist']);
    expect(where('Temporal bone')).toEqual(['skull']);
    expect(where('Metatarsal interosseous ligaments')).toEqual(['foot']);
  });
  it('근육이 맞는 부위에 있다', () => {
    const where = (s: string) => [...new Set(manifest.muscles.filter((m) => m.structures.includes(s)).map((m) => m.region))];
    expect(where('Extensor pollicis brevis')).toEqual(['forearm-muscles']);
    expect(where('Abductor pollicis brevis')).toEqual(['hand-muscles']);
    expect(where('Extensor digitorum longus')).toEqual(['calf-muscles']);
    expect(where('Extensor digitorum brevis')).toEqual(['foot-muscles']);
    expect(where('Quadratus femoris muscle')).toEqual(['gluteal-muscles']);
    expect(where('Rectus femoris muscle')).toEqual(['thigh-muscles']);
    expect(where('Rectus abdominis muscle')).toEqual(['abdominal-muscles']);
  });
});

describe('검색과 이름', () => {
  it.each([['췌장', 'pancreas'], ['허리', 'lumbar-spine'], ['갑상선', 'thyroid'], ['KNEE', 'knee'], ['맹장', 'appendix']])('%s 검색', (q, id) => {
    expect(search(q).map((r) => r.id)).toContain(id);
  });
  it('없는 부위는 빈 결과', () => expect(search('없는부위')).toEqual([]));
  it('근육 이름은 옛 용어로도, 병명으로도 찾는다', () => {
    expect(searchStructures('극상근').map((s) => s.struct)).toEqual(['supraspinatus']);
    expect(searchStructures('햄스트링')).toHaveLength(3);
    expect(searchDocs('테니스')).toEqual(['tennis-elbow']);
    expect(searchDocs('')).toEqual([]);
  });
  it('좌우를 표시한다', () => {
    expect(label({ region: 'shoulder-muscles', side: 'r', struct: 'supraspinatus' })).toContain('오른쪽 가시위근');
    expect(hasSides({ region: 'back-muscles', side: 'm', struct: 'rhomboids' })).toBe(true);
    expect(hasSides({ region: 'lumbar-spine', side: 'm', struct: 'disc' })).toBe(false);
    expect(label({ region: 'knee', side: 'l' })).toBe('왼쪽 무릎');
    expect(splitSide('Superior lobe of left lung')[1]).toBe('l');
    expect(splitSide('Femur.r')).toEqual(['Femur', 'r']);
  });
});

type Article = { id: number; title: string; updated: string | null; registered: string | null; sections: { title: string; html: string }[] };
const article = (id: number): Article => JSON.parse(readFileSync(`public/content/${id}.json`, 'utf8'));
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const used = ALL_DOCS.filter((d): d is number => typeof d === 'number');

describe('질환 글', () => {
  it('모든 부위와 모든 근육·뼈·장기에 글이 있다', () => {
    for (const sex of ['m', 'f'] as const) expect(REGIONS.filter((r) => existsIn(sex, r.id) && !articlesFor(r.id, sex).length)).toEqual([]);
    expect(Object.values(STRUCTURES).flat().filter((s) => !s[4].length)).toEqual([]);
  });
  it('연결한 글마다 제목이 있고, 쓰지 않는 요약 글이 없다', () => {
    expect(ALL_DOCS.filter((d) => !docTitle(d))).toEqual([]);
    expect(Object.keys(GUIDES).filter((g) => !ALL_DOCS.includes(g))).toEqual([]);
  });
  it('요약 글은 항목이 모두 채워져 있고, 번역 출처 기관의 이름을 쓰지 않는다', () => {
    const origin = JSON.parse(readFileSync('scripts/guide-sources.json', 'utf8'));
    for (const [id, g] of Object.entries(GUIDES)) {
      expect(g.title && g.what && g.signs.length && g.care.length && g.see.length, id).toBeTruthy();
      expect(origin[id], id).toMatch(/^[\w-]+(\/[\w-]+)+$/);
      expect(JSON.stringify(g), id).not.toMatch(/NHS|999|111/); // 영국 기관·전화번호가 남으면 안 된다
    }
  });
  it('연결한 글이 모두 저장돼 있고 출처에 쓸 제목과 날짜가 있다', () => {
    for (const id of used) { const a = article(id); expect(a.title, String(id)).toBeTruthy(); expect(a.updated ?? a.registered, String(id)).toMatch(/^\d{4}-\d\d-\d\d$/); }
  });
  it('본문에 허용한 서식 태그만 있다', () => {
    for (const id of used) for (const s of article(id).sections) expect(s.html.replace(/<\/?(p|br|b|strong|i|em|u|ul|ol|li|sub|sup|table|thead|tbody|tr|h[4-6]|div)>|<\/?t[dh]( (col|row)span="\d+")*>/g, ''), `${id} ${s.title}`).not.toMatch(/[<>]/);
  });
  it('아픈 곳의 인용문이 원문과 글자까지 같다', () => {
    for (const a of AREAS) for (const q of a.quotes ?? []) expect(article(q.article).sections.some((s) => text(s.html).includes(q.text)), `${a.ko}: ${q.text}`).toBe(true);
  });
  it('떨어진 부위를 보여줄 때는 근거 인용문이 있다', () => {
    for (const a of AREAS) if (a.referred) expect(a.quotes?.length, a.ko).toBeGreaterThan(0);
  });
  it('아픈 곳이 가리키는 부위가 모두 있다', () => {
    for (const a of AREAS) for (const p of [...a.parts, ...(a.referred ?? [])]) expect(byId.has(parsePart(p).region), `${a.id} ${p}`).toBe(true);
  });
});

describe('화면 상태', () => {
  it('주소로 저장하고 되살린다', () => {
    const r = { sex: 'f' as const, pin: { at: [-0.25, 1.34, -0.031] as [number, number, number], normal: [-1, 0, 0] as [number, number, number], span: 's' as const }, area: 'right-upper', selected: { region: 'kidney', side: 'r' as const, struct: 'ureter' }, doc: 6861 };
    expect(parseRoute(formatRoute(r))).toEqual(r);
    expect(parseRoute('#part=uterus.m').sex).toBe('f');
    expect(parseRoute('#doc=tennis-elbow').doc).toBe('tennis-elbow');
  });
  it('잘못된 주소는 무시한다', () => expect(parseRoute('#pin=1_2_3_0_0_0_m&area=x&part=y.z&doc=<b>')).toEqual({ sex: 'm', pin: null, area: null, selected: null, doc: null }));
});
