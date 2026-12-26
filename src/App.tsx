import { Component, type PointerEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { type AnyLayer, Body, layersOf } from './Body';
import { Panel } from './Panel';
import { docTitle, searchDocs } from './docs';
import { type Target, probe } from './probe';
import { type Pin, type Span, navigate, useRoute } from './route';
import type { Sex } from './structures';
import { AREAS, type Layer, type Mode, REGIONS, type Selection, areaById, byId, existsIn, label, parsePart, search, searchStructures } from './regions';

const MODES: [Mode, string][] = [['skin', '아픈 곳 짚기'], ['muscles', '근육'], ['bones', '뼈·관절'], ['organs', '장기']];
const SEXES: [Sex, string][] = [['m', '남성'], ['f', '여성']];
const LAYER_NAME: Record<Layer, string> = { bones: '뼈·관절', organs: '장기', muscles: '근육' };

class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="notice" role="alert"><p>3D 모델을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요. 목록과 검색으로는 계속 찾아볼 수 있습니다.</p><button onClick={() => location.reload()}>다시 불러오기</button></div>
      : this.props.children;
  }
}

function grouped<T>(items: T[], key: (t: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const i of items) m.set(key(i), [...(m.get(key(i)) ?? []), i]);
  return [...m];
}

export function App() {
  const route = useRoute();
  const { sex, selected, area, pin } = route;
  const layer = selected ? byId.get(selected.region)!.layer : null;
  // 몸을 짚어 들어온 경우가 아니면, 고른 부위가 있는 보기로 맞춘다. 근육 보기에는 뼈도 함께 나온다.
  const fit = useCallback((m: Mode): Mode => (pin ? m : layer ? (m === 'muscles' && layer === 'bones' ? m : layer) : area ? 'skin' : m), [pin, layer, area]);
  const [mode, setMode] = useState<Mode>(() => fit('skin'));
  useEffect(() => { setMode(fit); }, [fit]);
  const [span, setSpan] = useState<Span>(pin?.span ?? 'm');
  useEffect(() => { if (pin) setSpan(pin.span); }, [pin]);
  const [hovered, setHovered] = useState<Selection | null>(null);
  const [tab, setTab] = useState<'parts' | 'areas'>(area ? 'areas' : 'parts');
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [loaded, setLoaded] = useState<Partial<Record<AnyLayer, true>>>({});
  const [atlas, setAtlas] = useState<{ sex: Sex; targets: Target[] } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const tip = useRef<HTMLDivElement>(null);

  const hover = useCallback((s: Selection | null) => setHovered((h) => (h?.region === s?.region && h?.side === s?.side && h?.struct === s?.struct ? h : s)), []);
  const onReady = useCallback((targets: Target[]) => setAtlas({ sex, targets }), [sex]);
  const onLoaded = useCallback((l: AnyLayer) => setLoaded((x) => ({ ...x, [l]: true })), []);
  const focus = useMemo(() => (area ? [...areaById.get(area)!.parts, ...(areaById.get(area)!.referred ?? [])].map(parsePart).filter((p) => existsIn(sex, p.region)) : null), [area, sex]);
  const hits = useMemo(() => (pin && atlas?.sex === sex ? probe(atlas.targets, pin) : null), [pin, atlas, sex]);
  // 짚은 곳이나 아픈 곳 목록에서 들어왔으면 돌아갈 수 있게 남겨 둔다. 목록에서 새로 고르면 비운다.
  const select = (s: Selection, keep = false) => { navigate({ sex: byId.get(s.region)!.sex ?? sex, selected: s, ...(keep ? { pin, area } : {}) }); setListOpen(false); setHovered(null); };
  const place = (at: Pin['at'], normal: Pin['normal']) => navigate({ pin: { at, normal, span } });

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { navigate({}); setListOpen(false); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);

  const groups = useMemo(() => grouped(REGIONS.filter((r) => existsIn(sex, r.id) && (mode === 'skin' || r.layer === mode)), (r) => `${LAYER_NAME[r.layer]} / ${r.group}`), [mode, sex]);
  // 검색은 지금 보기와 상관없이 부위, 근육·뼈 이름, 병명을 모두 찾는다.
  const found = useMemo(() => (query.trim() ? { regions: search(query), structs: searchStructures(query), docs: searchDocs(query) } : null), [query]);

  const changeMode = (m: Mode) => {
    setHovered(null);
    setMode(m);
    if (pin) navigate({ pin }); else if (selected || area) navigate({});
  };
  // 두 몸은 겉모양이 달라 짚은 자리는 지우고, 두 몸에 모두 있는 부위를 보고 있었으면 그대로 둔다.
  const changeSex = (to: Sex) => {
    if (to === sex) return;
    setHovered(null);
    navigate({ sex: to, area, selected: !pin && selected && existsIn(to, selected.region, selected.struct) ? selected : null, doc: pin ? null : route.doc });
  };
  const moveTip = (e: PointerEvent) => { if (tip.current) tip.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`; };
  const open = !!(selected || area || route.doc || pin);
  const need: AnyLayer = selected && pin ? layer! : mode === 'skin' ? layersOf(sex)[0] : mode;
  const waiting = loaded[need] ? null : mode === 'skin' ? '인체 모델을 불러오는 중입니다' : `${LAYER_NAME[need as Layer]} 모델을 불러오는 중입니다`;

  return (
    <div className={open ? 'app with-panel' : 'app'}>
      <aside className={listOpen ? 'list open' : 'list'} aria-label="찾기">
        <h1>몸 지도</h1>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="부위, 근육, 병명 찾기" aria-label="부위, 근육, 병명 찾기" />
        {!found && (
          <div className="modes tabs" role="group" aria-label="찾는 방법">
            <button aria-pressed={tab === 'parts'} onClick={() => setTab('parts')}>부위 이름</button>
            <button aria-pressed={tab === 'areas'} onClick={() => setTab('areas')}>아픈 곳 목록</button>
          </div>
        )}
        <div className="scroll">
          {found ? (
            <>
              {found.regions.length > 0 && <section><h2>부위</h2><ul>{found.regions.map((r) => <li key={r.id}><button onClick={() => select({ region: r.id, side: 'm' })}>{r.ko}</button></li>)}</ul></section>}
              {found.structs.length > 0 && <section><h2>근육·뼈 하나하나</h2><ul>{found.structs.map((s) => <li key={s.region + s.struct}><button onClick={() => select(s)}>{label(s)}</button></li>)}</ul></section>}
              {found.docs.length > 0 && <section><h2>질환·증상</h2><ul>{found.docs.map((d) => <li key={d}><button onClick={() => { navigate({ doc: d }); setListOpen(false); }}>{docTitle(d)}</button></li>)}</ul></section>}
              {!found.regions.length && !found.structs.length && !found.docs.length && <p className="empty">"{query}"에 맞는 결과가 없습니다.</p>}
            </>
          ) : tab === 'parts' ? groups.map(([name, regions]) => (
            <section key={name}>
              <h2>{name}</h2>
              <ul>{regions.map((r) => <li key={r.id}><button aria-pressed={selected?.region === r.id} onClick={() => select({ region: r.id, side: 'm' })}>{r.ko}</button></li>)}</ul>
            </section>
          )) : grouped(AREAS, (a) => a.group).map(([name, areas]) => (
            <section key={name}>
              <h2>{name}</h2>
              <ul>{areas.map((a) => <li key={a.id}><button aria-pressed={area === a.id} onClick={() => { navigate({ area: a.id }); setListOpen(false); }}>{a.ko}</button></li>)}</ul>
            </section>
          ))}
        </div>
      </aside>
      {listOpen && <button className="scrim" aria-label="목록 닫기" onClick={() => setListOpen(false)} />}

      <main onPointerMove={moveTip}>
        <ModelBoundary>
          <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 30, position: [0, 0.9, 4.2], near: 0.02, far: 30 }} onPointerMissed={(e) => { if (e.type === 'click' && !pin) navigate({}); }}>
            <hemisphereLight args={['#ffffff', '#8e9aa3', 1.7]} />
            <directionalLight position={[2, 3, 4]} intensity={2} />
            <directionalLight position={[-3, 2, -4]} intensity={1.3} />
            <Body {...{ sex, mode, pin, span, focus, selected, hovered, resetKey, onLoaded }} onPin={place} onSelect={(s) => select(s, true)} onHover={hover} onReady={onReady} />
          </Canvas>
          {!waiting && !open && mode === 'skin' && <p className="hint">아픈 곳을 눌러 보세요. 끌면 몸이 돌아갑니다.</p>}
          {waiting && <p className="loading" role="status">{waiting}</p>}
        </ModelBoundary>
        <div className="bar">
          <button className="menu" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>찾기</button>
          <div className="modes" role="group" aria-label="표시할 부위">
            {MODES.map(([m, name]) => <button key={m} aria-pressed={mode === m} onClick={() => changeMode(m)}>{name}</button>)}
          </div>
          <div className="modes sexes" role="group" aria-label="성별">
            {SEXES.map(([s, name]) => <button key={s} aria-pressed={sex === s} onClick={() => changeSex(s)}>{name}</button>)}
          </div>
          <button className="reset" onClick={() => { navigate({}); setResetKey((k) => k + 1); }}>처음 시점</button>
        </div>
        <footer>
          의료 진단용이 아닙니다. 모델: BodyParts3D - The Database Center for Life Science - CC-BY-SA 2.1 Japan · Z-Anatomy - The open source atlas of anatomy - CC-BY-SA 4.0 · Human Reference Atlas - CC-BY 4.0 · <a href="models/LICENSE.txt" target="_blank">전체 출처</a> · 비상업적 이용 (CC BY-NC-SA 4.0)
        </footer>
      </main>

      {open && <Panel route={route} hits={hits} onSelect={(s) => select(s, true)} />}
      <div ref={tip} className="tip" hidden={!hovered}>{hovered && label(hovered)}</div>
    </div>
  );
}
