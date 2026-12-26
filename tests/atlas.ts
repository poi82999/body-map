import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Box3, BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Target } from '../src/probe';
import { existsIn } from '../src/regions';
import type { Pin, Span } from '../src/route';
import type { Sex } from '../src/structures';

/** 실제 모델 파일을 읽어 앱과 같은 형태로 만든다. */
export async function loadAtlas(sex: Sex = 'm'): Promise<Target[]> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const layers = await Promise.all(([['skin', sex === 'f' ? 'skin-f' : 'skin'], ['muscles', 'muscles'], ['bones', 'bones'], ['organs', 'organs'], ...(sex === 'f' ? [['organs', 'organs-f']] : [])] as [Target['layer'], string][]).map(async ([layer, file]) => {
    const doc = await io.read(`public/models/${file}.glb`);
    return doc.getRoot().listNodes().filter((n) => n.getMesh()).map((node): Target => {
      const prim = node.getMesh()!.listPrimitives()[0], P = prim.getAttribute('POSITION')!, v: number[] = [];
      const pos = new Float32Array(P.getCount() * 3);
      for (let i = 0; i < P.getCount(); i++) pos.set(P.getElement(i, v), i * 3);
      const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3)).setIndex(new BufferAttribute(Uint32Array.from(prim.getIndices()!.getArray()!), 1));
      geometry.boundsTree = new MeshBVH(geometry);
      geometry.computeBoundingBox();
      const matrix = new Matrix4().fromArray(node.getWorldMatrix()), { region, struct, side } = node.getExtras() as Pick<Target, 'region' | 'struct' | 'side'>;
      return { layer, region, struct, side, geometry, matrix, box: geometry.boundingBox!.clone().applyMatrix4(matrix) };
    });
  }));
  return layers.flat().filter((t) => t.layer === 'skin' || existsIn(sex, t.region, t.struct));
}

/** 구조물을 감싼 상자의 비율 위치(기본은 가운데)에서 한 방향으로 나가다 피부와 만나는 점을 짚는다. */
export function pinOver(atlas: Target[], region: string, struct: string, side: string, dir: [number, number, number], span: Span = 'm', at: [number, number, number] = [0.5, 0.5, 0.5]): Pin {
  const own = atlas.filter((t) => t.region === region && t.struct === struct && t.side === side), box = own.reduce((b, t) => b.union(t.box), new Box3());
  // 휘어진 근육은 상자 가운데가 몸 밖일 수 있어, 그 위치에서 가장 가까운 정점에서 출발한다.
  const goal = new Vector3(...at).multiply(box.getSize(new Vector3())).add(box.min), from = new Vector3(), p = new Vector3(), d = new Vector3(...dir).normalize();
  let best = Infinity;
  for (const t of own) for (let i = 0, P = t.geometry.getAttribute('position'); i < P.count; i++) { const e = p.fromBufferAttribute(P, i).applyMatrix4(t.matrix).distanceToSquared(goal); if (e < best) { best = e; from.copy(p); } }
  const skin = atlas.find((t) => t.layer === 'skin')!, ray = new Ray(from, d).applyMatrix4(skin.matrix.clone().invert());
  const [hit] = skin.geometry.boundsTree!.raycast(ray, DoubleSide).filter((h) => h.face!.normal.dot(ray.direction) > 0).sort((a, b) => a.distance - b.distance);
  if (!hit) throw new Error(`${region}/${struct}: 피부를 만나지 못함`);
  return { at: hit.point.applyMatrix4(skin.matrix).toArray(), normal: hit.face!.normal.clone().transformDirection(skin.matrix).toArray(), span };
}
