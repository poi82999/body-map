import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useThree } from '@react-three/fiber';
import { CameraControls, useGLTF } from '@react-three/drei';
import { Box3, BufferAttribute, type BufferGeometry, DoubleSide, FrontSide, Matrix3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import type { Target } from './probe';
import type { Layer, Mode, Selection, Side } from './regions';
import { existsIn } from './regions';
import { type Pin, SPANS, type Span } from './route';
import type { Sex } from './structures';

const COLORS: Record<string, string> = {
  bone: '#e6dcc3', cartilage: '#b9cdd0', tooth: '#f6f3e8', ligament: '#cdbf9f', disc: '#9fb9c4',
  brain: '#dba9a0', cerebellum: '#c58d86', eye: '#f1efe9', iris: '#4d6b78', heart: '#a8322f', artery: '#c8473d', vein: '#4d6796',
  lung: '#d98f8b', airway: '#d9c9a6', gland: '#c98a54', gut: '#d69a83', stomach: '#cc7f72', liver: '#7d3429', bile: '#5f8447',
  pancreas: '#d8ab6a', muscle: '#a8483f', tendon: '#dcd2bd', colon: '#b9786a', appendix: '#a85a4c', kidney: '#8c3f38', urinary: '#d3b168', spleen: '#6f3148', uterus: '#c4697a', ovary: '#e3b7a0', breast: '#e0b48c',
};
const ACCENT = '#1763e6';
export type AnyLayer = Layer | 'skin' | 'skin-f' | 'organs-f';
const FILES: Record<AnyLayer, string> = { skin: 'models/skin.glb', 'skin-f': 'models/skin-f.glb', 'organs-f': 'models/organs-f.glb', bones: 'models/bones.glb', organs: 'models/organs.glb', muscles: 'models/muscles.glb' };

// 관절을 고르면 맞닿은 뼈를 더 또렷하게 남겨 위치를 알 수 있게 한다.
const NEIGHBORS: Record<string, string[]> = {
  knee: ['thigh', 'lower-leg'], hip: ['pelvis', 'thigh'], elbow: ['upper-arm', 'forearm'], wrist: ['forearm', 'hand'], ankle: ['lower-leg', 'foot'], shoulder: ['upper-arm'],
};

type Look = 'normal' | 'hover' | 'selected' | 'near' | 'faded' | 'ghost';
interface Part extends Target { mesh: Mesh; tissue: string }

const cache = new Map<string, MeshStandardMaterial>();
function material(tissue: string, look: Look) {
  const key = `${tissue}/${look}`;
  let m = cache.get(key);
  if (!m) {
    const see = look === 'ghost' ? 0.09 : look === 'faded' ? 0.14 : look === 'near' ? 0.5 : 1;
    m = new MeshStandardMaterial({
      color: look === 'selected' ? ACCENT : COLORS[tissue] ?? '#cccccc', roughness: 0.62, transparent: see < 1, opacity: see, depthWrite: see >= 0.5,
      side: tissue === 'ligament' ? DoubleSide : FrontSide,
      emissive: ACCENT, emissiveIntensity: look === 'hover' ? 0.35 : look === 'selected' ? 0.12 : 0,
    });
    cache.set(key, m);
  }
  return m;
}

// 짚은 범위(붉은 원)와 마우스가 가리키는 범위(테두리)를 피부에 직접 칠한다.
const paint = { uPin: { value: new Vector3() }, uPinN: { value: new Vector3(0, 0, 1) }, uPinR: { value: 0 }, uAim: { value: new Vector3() }, uAimR: { value: 0 } };
function skinMaterial(ghost: boolean) {
  const m = new MeshStandardMaterial({ color: '#d3b7a3', roughness: 0.78, transparent: ghost, opacity: ghost ? 0.2 : 1, depthWrite: !ghost });
  // 성기 주위는 1.2cm 칸마다 한 색으로 뭉개는 모자이크로 가린다. 모델 자체도 이 자리를 매끈하게 고쳐 두었다.
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, paint);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vOut; uniform vec3 uPin, uPinN, uAim; uniform float uPinR, uAimR;\nvec3 cell; bool covered;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        cell = floor(vSpot / 0.012);
        { vec3 c = (cell + 0.5) * 0.012; covered = abs(c.x) < 0.052 && c.y > 0.735 && c.y < 0.862 && c.z > -0.01; }
        if (covered) diffuseColor.rgb *= 0.78 + 0.3 * fract(sin(dot(cell.xy, vec2(12.9898, 78.233))) * 43758.5453);
        if (uPinR > 0.0) {
          float d = distance(vSpot, uPin), w = fwidth(d);
          float same = step(-0.1, dot(normalize(vOut), uPinN));
          float area = (1.0 - smoothstep(uPinR - w, uPinR + w, d)) * same;
          float edge = area * smoothstep(uPinR - 0.0014 - w, uPinR - 0.0014, d);
          float dot_ = (1.0 - smoothstep(0.0025 - w, 0.0025 + w, d)) * same;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.07, 0.05), max(area * 0.62, max(edge, dot_)));
          diffuseColor.a = max(diffuseColor.a, area * 0.6);
        }
        if (uAimR > 0.0) {
          float d = distance(vSpot, uAim), w = fwidth(d);
          float ring = smoothstep(uAimR - 0.0016 - w, uAimR - 0.0016, d) * (1.0 - smoothstep(uAimR, uAimR + w, d));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.10, 0.14), ring * 0.75);
        }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (covered) normal = normalize((viewMatrix * vec4(0.0, 0.15, 1.0, 0.0)).xyz) * (gl_FrontFacing ? 1.0 : -1.0);');
  };
  m.customProgramCacheKey = () => 'skin-paint';
  return m;
}
const skinLooks = { solid: skinMaterial(false), ghost: skinMaterial(true) };

/** 그 성별을 보여주는 데 필요한 파일. 앞에 있는 것부터 받는다. */
export const layersOf = (sex: Sex): AnyLayer[] => (sex === 'f' ? ['skin-f', 'bones', 'muscles', 'organs', 'organs-f'] : ['skin', 'bones', 'muscles', 'organs']);

/** 클릭 판정용 색인을 만든다. 압축된 정수 좌표를 매번 풀지 않도록 실수 배열로 옮긴 뒤 계산한다. */
function indexGeometry(g: BufferGeometry) {
  if (g.boundsTree) return;
  const p = g.getAttribute('position'), flat = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { flat[i * 3] = p.getX(i); flat[i * 3 + 1] = p.getY(i); flat[i * 3 + 2] = p.getZ(i); }
  g.setAttribute('position', new BufferAttribute(flat, 3));
  g.boundsTree = new MeshBVH(g);
}

/** 레이어 하나를 받아 구조물 조각으로 풀어 올린다. */
function LayerLoader({ layer, onLoad }: { layer: AnyLayer; onLoad(layer: AnyLayer, parts: Part[]): void }) {
  const gltf = useGLTF(FILES[layer], false);
  useEffect(() => {
    const parts: Part[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const { region, struct, side, tissue } = o.userData as { region: string; struct: string; side: Side; tissue: string };
      o.geometry.computeBoundingBox();
      parts.push({ mesh: o, layer: layer === 'skin-f' ? 'skin' : layer === 'organs-f' ? 'organs' : layer, region, struct, side, tissue, geometry: o.geometry, matrix: o.matrixWorld, box: o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld) });
    });
    onLoad(layer, parts);
  }, [gltf, layer, onLoad]);
  return null;
}

const same = (a: Selection | null, p: Part) => !!a && a.region === p.region && (!a.struct || a.struct === p.struct) && (a.side === 'm' || a.side === p.side || p.side === 'm');

interface Props {
  sex: Sex; mode: Mode; pin: Pin | null; span: Span; focus: Selection[] | null; selected: Selection | null; hovered: Selection | null; resetKey: number;
  onPin(at: Pin['at'], normal: Pin['normal']): void; onSelect(s: Selection): void; onHover(s: Selection | null): void;
  onLoaded(layer: AnyLayer): void; onReady(targets: Target[]): void;
}

export function Body({ sex, mode, pin, span, focus, selected, hovered, resetKey, onPin, onSelect, onHover, onLoaded, onReady }: Props) {
  const [layers, setLayers] = useState<Partial<Record<AnyLayer, Part[]>>>({});
  const parts = useMemo(() => layersOf(sex).flatMap((l) => layers[l] ?? []).filter((p) => p.layer === 'skin' || existsIn(sex, p.region, p.struct)), [layers, sex]);
  const onLoad = useCallback((layer: AnyLayer, p: Part[]) => { setLayers((l) => ({ ...l, [layer]: p })); onLoaded(layer); }, [onLoaded]);
  // 처음 화면에 필요한 레이어를 먼저 받고 나머지를 이어 받는다.
  const [start] = useState(mode), first: AnyLayer = start === 'skin' ? layersOf(sex)[0] : start;
  const wanted = layers[first] ? layersOf(sex) : [first];
  const controls = useRef<CameraControls>(null);
  const { invalidate, size, raycaster, camera } = useThree();

  // 화면을 먼저 보여주고, 색인은 프레임을 막지 않게 조금씩 나눠 만든다.
  useEffect(() => {
    raycaster.firstHitOnly = true;
    let next = 0, timer = 0;
    const step = () => {
      for (const t = performance.now(); next < parts.length && performance.now() - t < 12; next++) indexGeometry(parts[next].geometry);
      if (next < parts.length) timer = window.setTimeout(step, 4);
      else if (layersOf(sex).every((l) => layers[l])) { performance.mark('picking-ready'); onReady(parts); }
    };
    timer = window.setTimeout(step, 30);
    return () => clearTimeout(timer);
  }, [parts, layers, sex, raycaster, onReady]);

  paint.uPinR.value = pin ? SPANS[pin.span] : 0;
  if (pin) { paint.uPin.value.set(...pin.at); paint.uPinN.value.set(...pin.normal); }
  useEffect(() => { invalidate(); });

  // 짚은 점이나 고른 구조물로 이동한다. 이미 잘 보이면 시점을 흔들지 않는다.
  const moved = useRef('');
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const spot = !selected && pin;
    const key = spot ? `pin ${pin.at}` : JSON.stringify([selected, focus, resetKey, size.width, size.height]);
    if (moved.current === key) return;
    const eye = c.getPosition(new Vector3()), target = c.getTarget(new Vector3());
    if (spot) {
      moved.current = key;
      const p = new Vector3(...pin.at), n = new Vector3(...pin.normal), view = eye.clone().sub(target), distance = view.length();
      const away = eye.clone().sub(p).normalize().dot(n) < 0.25, screen = p.clone().project(camera);
      if (distance < 1.3 && !away && Math.max(Math.abs(screen.x), Math.abs(screen.y)) < 0.75) return;
      const dir = away ? n.clone().setY(n.y * 0.5).normalize() : view.normalize();
      eye.copy(p).addScaledVector(dir, Math.min(distance, 1));
      void c.setLookAt(eye.x, eye.y, eye.z, p.x, p.y, p.z, true);
      return;
    }
    const box = new Box3(), targets = selected ? [selected] : focus;
    for (const p of parts) if (targets ? targets.some((t) => same(t, p)) : p.layer !== 'muscles') box.union(p.box);
    if (box.isEmpty()) return;
    moved.current = key;
    const center = box.getCenter(new Vector3()), extent = box.getSize(new Vector3());
    const tan = Math.tan((30 * Math.PI) / 360);
    const fit = Math.max(extent.y, Math.max(extent.x, extent.z) / (size.width / size.height)) / 2 / tan;
    const distance = targets ? Math.max(fit * (selected ? 1.9 : 1.35), 0.75) : fit * (size.width < 760 ? 1.5 : 1.2);
    if (targets) {
      eye.sub(target).setLength(distance).add(center);
      void c.setLookAt(eye.x, eye.y, eye.z, center.x, center.y, center.z, true);
    } else void c.setLookAt(center.x, center.y, center.z + distance, center.x, center.y, center.z, true);
  }, [selected, focus, pin, resetKey, parts, size.width, size.height, camera]);

  const aim = (e: ThreeEvent<PointerEvent> | null) => {
    paint.uAimR.value = e && e.pointerType === 'mouse' && !e.buttons ? SPANS[span] : 0;
    if (e) paint.uAim.value.copy(e.point);
    invalidate();
  };

  const selectedLayer = selected && parts.find((p) => p.region === selected.region)?.layer;
  const lookOf = (p: Part): Look | null => {
    if (same(selected, p)) return 'selected';
    if (selected) {
      if (NEIGHBORS[selected.region]?.includes(p.region) && (selected.side === 'm' || p.side === 'm' || selected.side === p.side)) return 'near';
      // 같은 부위의 나머지는 옅게 남긴다. 근육은 겹겹이 쌓여 있어 다른 부위까지 남기면 고른 근육이 묻힌다.
      return p.layer === 'bones' || (mode !== 'skin' && p.layer === selectedLayer && p.layer !== 'muscles') || p.region === selected.region ? 'faded' : null;
    }
    if (focus) return focus.some((f) => same(f, p)) ? 'normal' : p.layer === 'bones' ? 'faded' : null;
    if (mode === p.layer || (mode === 'muscles' && p.layer === 'bones')) return same(hovered, p) ? 'hover' : 'normal';
    return mode === 'organs' && p.layer === 'bones' ? 'ghost' : null;
  };

  return (
    <>
      {wanted.map((l) => <Suspense key={l} fallback={null}><LayerLoader layer={l} onLoad={onLoad} /></Suspense>)}
      <CameraControls ref={controls} makeDefault minDistance={0.2} maxDistance={7} smoothTime={0.28} />
      <group>
        {parts.map((p) => {
          if (p.layer === 'skin') {
            // 피부 보기에서는 언제든 다시 짚을 수 있다. 다른 보기에서는 짚은 자리를 알 수 있게 윤곽만 남긴다.
            if (mode !== 'skin' && !pin) return null;
            const solid = mode === 'skin' && !selected && !focus;
            return (
              <mesh
                key={p.mesh.uuid} geometry={p.geometry} matrix={p.matrix} matrixAutoUpdate={false} raycast={acceleratedRaycast}
                material={solid ? skinLooks.solid : skinLooks.ghost} renderOrder={solid ? 0 : 3}
                {...(mode === 'skin'
                  ? {
                      onClick: (e: ThreeEvent<MouseEvent>) => {
                        e.stopPropagation();
                        if (e.delta >= 6 || !e.face) return;
                        aim(null);
                        // 면마다 꺾이는 방향 대신 주변과 이어지는 부드러운 방향을 쓴다.
                        const N = p.geometry.getAttribute('normal'), n = new Vector3(), v = new Vector3();
                        for (const i of [e.face.a, e.face.b, e.face.c]) n.add(v.fromBufferAttribute(N, i));
                        n.applyMatrix3(new Matrix3().getNormalMatrix(p.matrix)).normalize();
                        onPin(e.point.toArray(), n.toArray());
                      },
                      onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); aim(e); },
                      onPointerOut: () => aim(null),
                    }
                  : {})}
              />
            );
          }
          // 피부 모델은 눈이 뚫려 있어 장기 모델의 눈으로 채운다.
          const filler = sex === 'm' && p.region === 'eye' && mode === 'skin' && !selected && !focus;
          const look = filler ? 'normal' : lookOf(p);
          if (!look) return null;
          const touchable = mode !== 'skin' && look !== 'ghost' && (mode === p.layer || look === 'selected' || (mode === 'muscles' && p.layer === 'bones'));
          const it = { region: p.region, side: p.side, struct: p.struct };
          return (
            <mesh
              key={p.mesh.uuid} geometry={p.geometry} matrix={p.matrix} matrixAutoUpdate={false} raycast={acceleratedRaycast}
              material={material(p.tissue, look)} renderOrder={look === 'faded' || look === 'ghost' ? 2 : 0}
              {...(filler ? { onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onPin(e.point.toArray(), [0, 0, 1]); } } : touchable
                ? {
                    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onSelect(it); },
                    onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (e.pointerType === 'mouse' && !e.buttons) onHover(it); },
                    onPointerOut: () => onHover(null),
                  }
                : {})}
            />
          );
        })}
      </group>
    </>
  );
}
