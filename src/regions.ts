import guides from './data/guides.json';
import links from './data/links.json';
import paired from './data/paired.json';
import { type DocId, MUSCLE_DOCS, STRUCTURES, STRUCT_SEX, type Sex, fits, structureById } from './structures';

export type Layer = 'bones' | 'organs' | 'muscles';
export type Side = 'l' | 'r' | 'm';
export type Mode = 'skin' | Layer;
export interface Region { id: string; layer: Layer; group: string; ko: string; en: string; alias?: string; sex?: Sex }
/** struct가 없으면 부위 전체, 있으면 그 안의 근육·뼈 하나를 가리킨다. */
export interface Selection { region: string; side: Side; struct?: string }
export interface Guide { title: string; what: string; signs: string[]; care: string[]; see: string[] }

const b = (group: string, id: string, ko: string, en: string, alias?: string): Region => ({ id, layer: 'bones', group, ko, en, alias });
const m = (group: string, id: string, ko: string, en: string, alias?: string): Region => ({ id, layer: 'muscles', group, ko, en, alias });
const o = (group: string, id: string, ko: string, en: string, alias?: string, sex?: Sex): Region => ({ id, layer: 'organs', group, ko, en, alias, sex });

export const REGIONS: Region[] = [
  b('머리·목', 'skull', '머리뼈', 'Skull', '두개골 머리 광대'),
  b('머리·목', 'jaw', '턱·치아', 'Jaw and teeth', '턱관절 이빨 하악'),
  b('머리·목', 'larynx', '후두·목뿔뼈', 'Larynx and hyoid', '목젖 설골 성대'),
  b('척추·몸통', 'cervical-spine', '목뼈', 'Cervical spine', '경추 목디스크 목'),
  b('척추·몸통', 'thoracic-spine', '등뼈', 'Thoracic spine', '흉추 등'),
  b('척추·몸통', 'lumbar-spine', '허리뼈', 'Lumbar spine', '요추 허리디스크 허리'),
  b('척추·몸통', 'ribs', '갈비뼈·복장뼈', 'Ribs and sternum', '늑골 흉골 가슴'),
  b('척추·몸통', 'pelvis', '골반', 'Pelvis', '엉치뼈 꼬리뼈 천골 미골'),
  b('팔', 'shoulder', '어깨', 'Shoulder', '견갑골 쇄골 어깨뼈 빗장뼈'),
  b('팔', 'upper-arm', '위팔뼈', 'Humerus', '상완골 팔뚝'),
  b('팔', 'elbow', '팔꿈치', 'Elbow', '팔꿉 주관절'),
  b('팔', 'forearm', '아래팔뼈', 'Forearm', '요골 척골 전완'),
  b('팔', 'wrist', '손목', 'Wrist', '수근골 손목뼈'),
  b('팔', 'hand', '손·손가락', 'Hand', '손가락뼈 수지'),
  b('다리', 'hip', '엉덩관절', 'Hip joint', '고관절 엉덩이'),
  b('다리', 'thigh', '넙다리뼈', 'Femur', '대퇴골 허벅지'),
  b('다리', 'knee', '무릎', 'Knee', '슬개골 반월판 십자인대 연골'),
  b('다리', 'lower-leg', '종아리뼈·정강뼈', 'Tibia and fibula', '경골 비골 정강이'),
  b('다리', 'ankle', '발목·발꿈치', 'Ankle and heel', '복사뼈 뒤꿈치 족관절'),
  b('다리', 'foot', '발·발가락', 'Foot', '발등 발바닥 족부'),
  o('머리·목', 'brain', '뇌', 'Brain', '대뇌 소뇌 뇌간'),
  o('머리·목', 'eye', '눈', 'Eye', '안구 각막'),
  o('머리·목', 'thyroid', '갑상샘', 'Thyroid gland', '갑상선 부갑상선'),
  o('가슴', 'heart', '심장', 'Heart', '관상동맥 염통'),
  o('가슴', 'aorta', '대동맥', 'Aorta', '혈관'),
  o('가슴', 'lungs', '폐', 'Lung', '허파'),
  o('가슴', 'airway', '기관·기관지', 'Trachea and bronchi', '기도 숨길'),
  o('가슴', 'esophagus', '식도', 'Oesophagus', '목넘김'),
  o('배', 'stomach', '위', 'Stomach', '위장'),
  o('배', 'liver', '간', 'Liver', '간장'),
  o('배', 'gallbladder', '쓸개', 'Gallbladder', '담낭 담관'),
  o('배', 'pancreas', '이자', 'Pancreas', '췌장'),
  o('배', 'spleen', '지라', 'Spleen', '비장'),
  o('배', 'small-intestine', '작은창자', 'Small intestine', '소장 십이지장'),
  o('배', 'large-intestine', '큰창자', 'Large intestine', '대장 결장'),
  o('배', 'appendix', '막창자꼬리', 'Appendix', '맹장 충수'),
  o('비뇨·생식', 'kidney', '콩팥', 'Kidney', '신장 요관'),
  o('비뇨·생식', 'adrenal', '부신', 'Adrenal gland', '콩팥위샘'),
  o('비뇨·생식', 'bladder', '방광', 'Urinary bladder', '요도'),
  o('비뇨·생식', 'prostate', '전립샘', 'Prostate', '전립선 정낭', 'm'),
  o('비뇨·생식', 'testis', '고환', 'Testis', '부고환 정소', 'm'),
  o('비뇨·생식', 'uterus', '자궁', 'Uterus', '생리통 자궁근종', 'f'),
  o('비뇨·생식', 'ovary', '난소·나팔관', 'Ovary and uterine tube', '자궁관 배란통', 'f'),
  o('가슴', 'breast', '유방', 'Breast', '젖샘 유선 가슴', 'f'),
  m('머리·목', 'face-muscles', '얼굴·씹기근육', 'Facial and masticatory muscles', '안면근 저작근 깨물근 표정근'),
  m('머리·목', 'neck-muscles', '목근육', 'Neck muscles', '경부근 목빗근 흉쇄유돌근 뒷목'),
  m('몸통', 'chest-muscles', '가슴근육', 'Chest muscles', '흉근 대흉근 갈비사이근'),
  m('몸통', 'diaphragm', '가로막', 'Diaphragm', '횡격막 딸꾹질'),
  m('몸통', 'abdominal-muscles', '배근육', 'Abdominal muscles', '복근 복직근'),
  m('몸통', 'back-muscles', '등·허리근육', 'Back muscles', '승모근 등세모근 광배근 척추세움근 기립근'),
  m('몸통', 'pelvic-floor', '골반바닥근육', 'Pelvic floor muscles', '골반저근 항문 괄약근'),
  m('팔', 'shoulder-muscles', '어깨근육', 'Shoulder muscles', '삼각근 어깨세모근 회전근개 돌림근띠'),
  m('팔', 'arm-muscles', '위팔근육', 'Upper arm muscles', '이두근 삼두근 알통'),
  m('팔', 'forearm-muscles', '아래팔근육', 'Forearm muscles', '전완근'),
  m('팔', 'hand-muscles', '손근육', 'Hand muscles', '엄지두덩'),
  m('다리', 'gluteal-muscles', '엉덩이근육', 'Gluteal muscles', '둔근 대둔근 이상근 장요근'),
  m('다리', 'thigh-muscles', '허벅지근육', 'Thigh muscles', '대퇴사두근 햄스트링 넙다리네갈래근'),
  m('다리', 'calf-muscles', '종아리근육', 'Calf and shin muscles', '비복근 장딴지 아킬레스건 발꿈치힘줄'),
  m('다리', 'foot-muscles', '발근육', 'Foot muscles', '발바닥근막 족저근막'),
];

export interface Area { id: string; group: string; ko: string; parts: string[]; referred?: string[]; articles: DocId[]; extra?: DocId[]; quotes?: { article: number; text: string }[] }
export const AREAS: Area[] = links.areas;
export const areaById = new Map(AREAS.map((a) => [a.id, a]));
export const GUIDES = guides as Record<string, Guide>;

const uniq = <T,>(a: T[]) => [...new Set(a)];
/** 부위 전체의 글: 안에 있는 구조물의 글을 앞에서부터 번갈아 모으고, 부위에만 붙은 글을 뒤에 둔다. */
export function articlesFor(region: string, sex?: Sex): DocId[] {
  const lists = (STRUCTURES[region] ?? []).map((s) => s[4]), mixed: DocId[] = [];
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) if (i < l.length) mixed.push(l[i]);
  return uniq([...mixed, ...((links.regions as Record<string, number[]>)[region] ?? [])]).filter((d) => !sex || fits(d, sex));
}
/** 구조물 하나의 글. 근육이면 근육통에 두루 해당하는 글을 덧붙인다. */
export function articlesOf(region: string, struct: string, sex: Sex): DocId[] {
  return uniq([...(structureById(region, struct)?.[4] ?? []), ...(byId.get(region)?.layer === 'muscles' ? MUSCLE_DOCS : [])]).filter((d) => fits(d, sex));
}

/** "kidney:r"처럼 한쪽만 가리킬 수 있는 표기를 선택 값으로 바꾼다. */
export function parsePart(part: string): Selection {
  const [region, side = 'm'] = part.split(':');
  return { region, side: side as Side };
}

/** 그 성별의 모델에 있는 부위·구조물인지 */
export const existsIn = (sex: Sex, region: string, struct?: string) => (byId.get(region)?.sex ?? STRUCT_SEX[`${region}/${struct}`] ?? sex) === sex;

export const byId = new Map(REGIONS.map((r) => [r.id, r]));

export const label = ({ region, side, struct }: Selection) =>
  `${side === 'l' ? '왼쪽 ' : side === 'r' ? '오른쪽 ' : ''}${(struct && structureById(region, struct)?.[2]) ?? byId.get(region)?.ko ?? region}`;

const norm = (s: string) => s.toLowerCase().replace(/[\s·]/g, '');

export function search(query: string, regions = REGIONS): Region[] {
  const q = norm(query);
  return q ? regions.filter((r) => norm(r.ko + r.en + (r.alias ?? '')).includes(q)) : regions;
}

/** 근육·뼈 이름으로 찾는다. 부위와 이름이 같은 것은 부위 검색에 나오므로 뺀다. */
export function searchStructures(query: string): Selection[] {
  const q = norm(query);
  if (!q) return [];
  return REGIONS.flatMap((r) => (STRUCTURES[r.id].length > 1 ? STRUCTURES[r.id].filter((s) => norm(s[2]).includes(q)).map((s) => ({ region: r.id, side: 'm' as const, struct: s[0] })) : []));
}

const pairedStructs = new Set(paired);
// 전체가 좌우 한 쌍인 부위. 등·목·얼굴처럼 가운데 걸친 부위는 구조물마다 달라 모델에서 뽑은 목록을 쓴다.
const PAIRED = new Set('shoulder upper-arm elbow forearm wrist hand hip thigh knee lower-leg ankle foot eye lungs kidney adrenal testis ovary breast shoulder-muscles arm-muscles forearm-muscles hand-muscles gluteal-muscles thigh-muscles calf-muscles foot-muscles'.split(' '));
export const hasSides = ({ region, struct }: Selection) => (struct ? pairedStructs.has(`${region}/${struct}`) : PAIRED.has(region));
