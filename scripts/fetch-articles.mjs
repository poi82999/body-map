// links.json과 structures.ts가 가리키는 국가건강정보포털 글을 받아 원문 그대로 저장한다.
// 공공누리 제4유형(출처표시, 상업적 이용금지, 변경금지) 표시가 있는 글만 허용한다. 문장은 고치지 않고 서식 태그와 매체만 걷어낸다.
import { existsSync } from 'node:fs';
import { readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { parse } from 'node-html-parser';
import { MUSCLE_DOCS, SKIN_DOCS, STRUCTURES } from '../src/structures.ts';

const root = new URL('..', import.meta.url);
const VIEW = 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do';
const KEEP = new Set('p br b strong i em u ul ol li sub sup table thead tbody tr th td h4 h5 h6 div'.split(' '));
const DROP = new Set('button script style img video audio source iframe svg object embed input textarea select nav'.split(' '));
const esc = (s) => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function clean(node) {
  if (node.nodeType === 3) return esc(node.rawText.replace(/\s+/g, ' '));
  if (node.nodeType !== 1) return '';
  const tag = node.rawTagName?.toLowerCase() ?? '';
  if (DROP.has(tag)) return '';
  const inner = node.childNodes.map(clean).join('');
  if (!KEEP.has(tag)) return inner;
  if (tag === 'br') return '<br>';
  if (/^(p|div|li|b|strong|u|i|em|h\d)$/.test(tag) && !inner.replace(/<br>|&nbsp;|\s/g, '')) return '';
  const span = ['td', 'th'].includes(tag) ? ['colspan', 'rowspan'].map((a) => (/^\d+$/.test(node.getAttribute(a) ?? '') ? ` ${a}="${node.getAttribute(a)}"` : '')).join('') : '';
  return `<${tag}${span}>${inner}</${tag}>`;
}

async function load(id) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(VIEW, { method: 'POST', body: new URLSearchParams({ cntnts_sn: id }), signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) { if (attempt === 3) throw new Error(`${id}: ${e.message}`); }
  }
}

async function article(id) {
  const html = await load(id), doc = parse(html);
  if (!doc.querySelector('.open-box a[href*="licenseType4"]')) throw new Error(`${id}: 공공누리 제4유형 표시가 없습니다`);
  const title = doc.querySelector('#subContentSj')?.text.trim();
  const date = (k) => new RegExp(`${k} :</strong>\\s*([\\d-]+)`).exec(html)?.[1] ?? null;
  const divs = doc.querySelectorAll('div').filter((d) => /^contentsDiv\d+$/.test(d.id));
  let media = false;
  const sections = divs.map((d) => {
    const h = d.querySelector('h3'), name = h?.childNodes.filter((n) => n.nodeType === 3).map((n) => n.text).join('').trim();
    h?.remove();
    const hasMedia = !!d.querySelector('img, video, iframe');
    if (hasMedia) media = true;
    const body = clean(d).replace(/^<div>|<\/div>$/g, '').replace(/(<br>\s*){3,}/g, '<br><br>').trim();
    // 그림이나 동영상만 있는 단락은 빼지 않고 원문을 보라고 안내한다.
    return body || !hasMedia ? { title: name, html: body } : { title: name, html: '', mediaOnly: true };
  }).filter((s) => s.title && (s.html || s.mediaOnly));
  // 목차에 있는 단락이 하나라도 빠지면 조용히 넘어가지 않는다.
  const toc = [...new Set([...html.matchAll(/href="#(contentsDiv\d+)"/g)].map((m) => m[1]))];
  const missing = toc.filter((t) => !divs.some((d) => d.id === t));
  if (missing.length || sections.length < toc.length) throw new Error(`${id}: 단락 누락 (목차 ${toc.length}, 추출 ${sections.length})`);
  if (!title || !sections.length) throw new Error(`${id}: 본문을 찾지 못했습니다`);
  return { id, title, registered: date('등록일자'), updated: date('업데이트'), media, sections };
}

if (process.argv[1]?.endsWith('fetch-articles.mjs')) {
  const links = JSON.parse(await readFile(new URL('src/data/links.json', root), 'utf8'));
  const ids = [...new Set([...Object.values(links.regions).flat(), ...links.areas.flatMap((a) => [...a.articles, ...(a.extra ?? []), ...(a.quotes ?? []).map((q) => q.article)]), ...Object.values(STRUCTURES).flat().flatMap((s) => s[4]), ...MUSCLE_DOCS, ...SKIN_DOCS])].filter((id) => typeof id === 'number'); // 문자 id는 guides.json의 글
  const refresh = process.argv.includes('--refresh'); // 이미 받은 글도 최신본으로 다시 받는다
  const queue = [...ids], index = {}, errors = [];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let id; (id = queue.shift());) {
      try {
        const file = new URL(`public/content/${id}.json`, root);
        const a = !refresh && existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : await article(id);
        index[id] = { title: a.title, updated: a.updated };
        await writeFile(file, JSON.stringify(a));
      } catch (e) { errors.push(e.message); }
    }
  }));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  for (const f of await readdir(new URL('public/content/', root))) if (/^\d+\.json$/.test(f) && !index[f.slice(0, -5)]) await unlink(new URL(`public/content/${f}`, root));
  await writeFile(new URL('src/data/articles.json', root), JSON.stringify(index, null, 1));
  console.log(`글 ${ids.length}개 저장`);
}
