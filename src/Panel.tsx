import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { docTitle } from './docs';
import { type Cause, type Hit, mainHit, rankDocs } from './probe';
import { GUIDES, type Guide, type Selection, areaById, articlesFor, articlesOf, byId, existsIn, hasSides, label, parsePart } from './regions';
import { type Route, type Span, navigate } from './route';
import { type DocId, STRUCTURES, structureById } from './structures';

const SITE = 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do';
const SPAN_NAMES: [Span, string, string][] = [['s', '좁게', '손가락 끝만큼'], ['m', '보통', '손가락 세 개만큼'], ['l', '넓게', '손바닥만큼']];
const CAUSES: [Cause, string][] = [['muscles', '근육·힘줄'], ['bones', '뼈·관절'], ['organs', '장기'], ['skin', '피부·신경']];

interface Article { id: number; title: string; registered: string | null; updated: string | null; media: boolean; sections: { title: string; html: string; mediaOnly?: true }[] }

function useArticle(id: DocId) {
  const [state, setState] = useState<{ id: DocId; article?: Article; failed?: boolean }>({ id });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setState({ id });
    fetch(`content/${id}.json`, { signal: abort.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((article: Article) => setState({ id, article }))
      .catch(() => { if (!abort.signal.aborted) setState({ id, failed: true }); });
    return () => abort.abort();
  }, [id, attempt]);
  return { ...(state.id === id ? state : { id }), retry: () => setAttempt((n) => n + 1) };
}

function ArticleView({ id }: { id: DocId }) {
  const { article, failed, retry } = useArticle(id);
  if (failed) return <div className="block"><p>글을 불러오지 못했습니다.</p><button className="line" onClick={retry}>다시 불러오기</button></div>;
  if (!article) return <p className="block" role="status">글을 불러오는 중입니다</p>;
  return (
    <>
      <div className="sections">
        {article.sections.map((s, i) => (
          <details key={i} open={i === 0}>
            <summary>{s.title}</summary>
            {s.mediaOnly && <p className="prose">이 단락은 그림이나 동영상으로만 되어 있습니다. 아래 "포털에서 원문 보기"에서 볼 수 있습니다.</p>}
            {/* 수집할 때 허용한 서식 태그만 남긴 HTML이다 (scripts/fetch-articles.mjs) */}
            <div className="prose" dangerouslySetInnerHTML={{ __html: s.html }} />
          </details>
        ))}
      </div>
      <div className="source">
        <p>출처: 질병관리청 국가건강정보포털(health.kdca.go.kr), "{article.title}", {article.updated ?? article.registered}, {SITE}?cntnts_sn={id}</p>
        <p>
          <a href="https://www.kogl.or.kr/info/licenseType4.do" target="_blank" rel="noopener noreferrer">공공누리 제4유형</a>: 출처표시, 상업적 이용금지, 변경금지.
          {article.media && ' 그림과 동영상은 원문에서 볼 수 있습니다.'}
        </p>
        {/* 포털은 글 번호를 양식으로 보내야 해당 글을 연다 */}
        <form method="post" action={SITE} target="_blank" rel="noopener"><input type="hidden" name="cntnts_sn" value={id} /><button className="line">포털에서 원문 보기</button></form>
      </div>
    </>
  );
}

function GuideView({ guide }: { guide: Guide }) {
  const Items = ({ title, items }: { title: string; items: string[] }) => <><h3>{title}</h3><ul className="plain">{items.map((t) => <li key={t}>{t}</li>)}</ul></>;
  return (
    <>
      <p className="lead">{guide.what}</p>
      <Items title="증상" items={guide.signs} />
      <Items title="관리와 치료" items={guide.care} />
      <Items title="진료가 필요할 때" items={guide.see} />
      <div className="source">
        <p>영국 공공부문 정보를 한국어로 옮겨 요약한 글입니다. 의료인의 검수를 받지 않았고, 국내 진료 지침과 다를 수 있습니다.</p>
        <p lang="en">Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>.</p>
      </div>
    </>
  );
}

/** 처음 몇 개만 보여주고 나머지는 펼친다. */
function More<T>({ items, first, render, className }: { items: T[]; first: number; render(item: T): ReactNode; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul className={className}>{(open ? items : items.slice(0, first)).map(render)}</ul>
      {!open && items.length > first && <button className="more" onClick={() => setOpen(true)}>{items.length - first}개 더 보기</button>}
    </>
  );
}

function DocList({ docs, route, first = 12 }: { docs: { doc: DocId; from?: string }[]; route: Route; first?: number }) {
  return (
    <More className="docs" first={first} items={docs} render={({ doc, from }) => (
      <li key={doc}><button onClick={() => navigate({ ...route, doc })}>{docTitle(doc)}{from && <small>{from}</small>}</button></li>
    )} />
  );
}

const depthText = (m: number) => (m < 0.0075 ? '1cm 이내' : `${Math.round(m * 100)}cm`);

function PinView({ route, hits, onSelect }: { route: Route; hits: Hit[] | null; onSelect(s: Selection): void }) {
  const pin = route.pin!;
  const ranked = useMemo(() => (hits ? rankDocs(hits, route.sex) : null), [hits, route.sex]);
  const depth = (cause: Cause) => Math.min(cause === 'skin' ? 98 : 99, ...(hits ?? []).filter((h) => h.layer === cause).map((h) => h.depth));
  return (
    <>
      <h3 id="span">아픈 범위</h3>
      <div className="modes sides spans" role="group" aria-labelledby="span">
        {SPAN_NAMES.map(([span, name, hint]) => (
          <button key={span} aria-pressed={pin.span === span} onClick={() => navigate({ ...route, pin: { ...pin, span } }, true)}>{name}<small>{hint}</small></button>
        ))}
      </div>
      {!ranked ? <p className="block" role="status">짚은 곳 아래를 찾는 중입니다</p> : (
        <>
          <p className="note">짚은 곳 아래에 있는 구조와, 그와 관련될 수 있는 질환·증상입니다. 가까운 순서이며 가능성이 높은 순서가 아닙니다.</p>
          {[...CAUSES].sort((a, b) => depth(a[0]) - depth(b[0])).map(([cause, name]) => ranked[cause].length > 0 && (
            <section key={cause + pin.at} className="cause">
              <h3>{name}</h3>
              {cause === 'organs' && <p className="note">장기의 통증은 넓게 퍼져 느껴질 수 있어, 짚은 범위보다 조금 넓게 찾았습니다.</p>}
              <More className="chips" first={5} items={(hits ?? []).filter((h) => h.layer === cause)} render={(h) => (
                <li key={h.region + h.struct + h.side}>
                  <button onClick={() => onSelect({ region: h.region, side: h.side, struct: h.struct })}>{label(h)} <small>깊이 {depthText(h.depth)}</small></button>
                </li>
              )} />
              <DocList route={route} first={5} docs={ranked[cause].map((r) => ({ doc: r.doc, from: [...new Set(r.from.map((s) => label({ ...s, side: 'm' })))].slice(0, 3).join(', ') }))} />
            </section>
          ))}
        </>
      )}
    </>
  );
}

export function Panel({ route, hits, onSelect }: { route: Route; hits: Hit[] | null; onSelect(s: Selection): void }) {
  const { sex, selected, doc, pin } = route;
  const area = route.area ? areaById.get(route.area)! : null;
  const region = selected && byId.get(selected.region)!;
  const struct = selected?.struct ? structureById(selected.region, selected.struct) : null;
  const known = doc && docTitle(doc) ? doc : null;
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.scrollTo(0, 0); }, [route.area, selected?.region, selected?.struct, known, pin?.at.join()]);

  // 짚은 곳의 이름은 가장 얕고 넓게 걸친 구조물이 속한 부위로 부른다.
  const main = hits && mainHit(hits);
  const pinName = main ? `${label({ region: main.region, side: main.side })} 부근` : '짚은 곳';
  const home = selected ? label(selected) : pin ? pinName : area?.ko;
  const back = known && home ? { to: { ...route, doc: null }, name: home }
    : selected && pin ? { to: { pin }, name: pinName } : selected && area ? { to: { area: area.id }, name: area.ko } : null;
  const Chips = ({ parts }: { parts: Selection[] }) => <ul className="chips">{parts.map((s) => <li key={s.region + s.side + s.struct}><button onClick={() => onSelect(s)}>{label(s)}</button></li>)}</ul>;
  const siblings = region && STRUCTURES[region.id].length > 1 ? STRUCTURES[region.id].filter((s) => s[0] !== selected.struct && existsIn(sex, region.id, s[0])).map((s) => ({ region: region.id, side: selected.side, struct: s[0] })) : [];

  return (
    <aside className="detail" ref={top} aria-label="질환 정보">
      <div className="head">
        {back ? <button className="back" onClick={() => navigate(back.to)}>← {back.name}</button> : <span />}
        <button onClick={() => navigate({})}>닫기</button>
      </div>
      <h2>{known ? docTitle(known) : home}</h2>
      {!known && struct?.[3] && <p className="en">{struct[3]}</p>}
      {!known && region && !struct && <p className="en" lang="en">{region.en}</p>}
      <p className="urgent">갑자기 심하게 아프거나, 숨쉬기 어렵거나, 의식이 흐려지면 바로 <a href="tel:119">119</a>에 전화하세요.</p>

      {known ? (GUIDES[known] ? <GuideView guide={GUIDES[known]} /> : <ArticleView id={known} />) : selected && region ? (
        <>
          {hasSides(selected) && (
            <div className="modes sides" role="group" aria-label="좌우 선택">
              {([['r', '오른쪽'], ['m', '양쪽'], ['l', '왼쪽']] as const).map(([side, name]) => (
                <button key={side} aria-pressed={selected.side === side} onClick={() => navigate({ ...route, selected: { ...selected, side } }, true)}>{name}</button>
              ))}
            </div>
          )}
          {!struct && siblings.length > 0 && <><h3>{region.layer === 'muscles' ? '근육 하나씩 보기' : '하나씩 보기'}</h3><Chips parts={siblings} /></>}
          <h3>관련될 수 있는 질환과 증상</h3>
          <DocList key={selected.region + selected.struct} route={route} docs={(struct ? articlesOf(region.id, struct[0], sex) : articlesFor(region.id, sex)).map((d) => ({ doc: d }))} />
          {struct && siblings.length > 0 && (
            <><h3>{region.ko}의 다른 {region.layer === 'muscles' ? '근육' : '구조'}</h3><Chips parts={siblings} /></>
          )}
          {region.layer !== 'muscles' && <p className="note">암은 <a href="https://www.cancer.go.kr" target="_blank" rel="noopener noreferrer">국가암정보센터</a>에서 따로 안내합니다.</p>}
        </>
      ) : pin ? <PinView {...{ route, hits, onSelect }} /> : area && (
        <>
          <h3>먼저 읽어볼 글</h3>
          <DocList docs={area.articles.map((d) => ({ doc: d }))} route={route} />
          {area.quotes?.map((q) => (
            <blockquote key={q.text}><p>{q.text}</p><button onClick={() => navigate({ ...route, doc: q.article })}>질병관리청 국가건강정보포털 "{docTitle(q.article)}"에서 발췌</button></blockquote>
          ))}
          <h3>이 근처에 있는 부위</h3>
          <Chips parts={area.parts.map(parsePart).filter((p) => existsIn(sex, p.region))} />
          {area.referred && <><h3>떨어져 있지만 통증이 퍼질 수 있는 부위</h3><Chips parts={area.referred.map(parsePart)} /></>}
          {sex === 'f' && area.extra && <><h3>자궁·난소와 관련된 글</h3><DocList docs={area.extra.map((d) => ({ doc: d }))} route={route} /></>}
        </>
      )}
      {!known && sex === 'f' && <p className="note">여성 모델의 뼈와 근육은 남성 모델을 함께 씁니다. 골반 모양과 근육 크기는 실제와 다를 수 있습니다.</p>}
      {!known && <p className="note">가까이 있거나 관련된 정보를 모은 것이며, 원인을 진단하지 않습니다. 어느 글을 어느 부위에 붙일지도 의료인의 검수를 받지 않았습니다. 증상이 계속되면 의료진과 상의하세요.</p>}
    </aside>
  );
}
