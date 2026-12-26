# 몸 지도

3D 인체의 피부에서 아픈 곳을 짚으면 그 아래의 근육, 뼈, 장기를 하나씩 보여주고 관련 건강정보를 읽게 해 주는 (남성·여성 선택) 비상업 웹사이트입니다. 의료 진단용이 아닙니다.

## 실행

```bash
npm install
npm run dev      # 개발 서버
npm test         # 모델 연결, 짚은 곳 찾기, 글, 검색 검사
npm run build    # dist/ 에 정적 사이트 생성
npm run articles # 새로 연결한 질환 글 받기 (-- --refresh 를 붙이면 전부 최신본으로)
npm run models   # 원본을 받아 3D 모델을 다시 생성 (평소에는 필요 없음)
npm run skin     # 남녀 피부와 여성 장기만 다시 생성 (Node 22.18 이상 필요. 처음에는 30초쯤 걸림)
```

## 배포

`main`에 푸시하면 GitHub Actions가 빌드해서 https://poi82999.github.io/body-map/ 에 올립니다. 검색 엔진에는 나오지 않도록 `noindex`를 넣었습니다.

## 구조

- `src/structures.ts`: 근육·뼈·인대·장기 하나하나의 이름, 하는 일, 관련 글
- `src/probe.ts`: 짚은 범위 아래에 무엇이 있는지 찾고 글을 가까운 순서로 정렬
- `scripts/build-skin.mjs`: BodyParts3D 피부를 뼈·근육 모델에 맞춰 변형
- `scripts/build-female.mjs`: Human Reference Atlas의 여성 피부와 장기를 같은 뼈대에 맞춰 변형
- `src/regions.ts`: 클릭할 수 있는 부위의 이름과 검색어
- `scripts/region-rules.mjs`: 원본 구조물을 부위로 묶는 규칙
- `scripts/build-models.mjs`: 병합·경량화 후 `public/models/` 생성
- `src/data/links.json`: 부위 전체와 아픈 곳 목록에 연결할 글 번호
- `src/data/guides.json`: 번역·요약한 글. 원본 주소는 `scripts/guide-sources.json`
- `scripts/fetch-articles.mjs`: 글을 받아 `public/content/`에 저장
- `src/Panel.tsx`: 질환 정보 패널
- `src/route.ts`: 화면 상태를 주소에 저장 (뒤로 가기, 링크 공유)
- `src/Body.tsx`: 3D 표시, 클릭, 카메라 이동

부위를 추가하려면 `regions.ts`, `region-rules.mjs`, `structures.ts`에 같은 id를 넣고 `npm run models`와 `npm test`를 실행합니다.

## 남성과 여성

- 성별은 주소의 `sex=f`로 정하고 표시가 없으면 남성입니다. 한쪽 성별에만 있는 부위는 `regions.ts`의 `sex`, 구조물은 `STRUCT_SEX`, 글은 `DOC_SEX`(`structures.ts`)에 적습니다.
- 여성은 피부와 장기만 여성 모델이고 뼈와 근육은 남성 모델을 함께 씁니다.
- 성기 부위는 모델 단계에서 평평하게 만들고(`flatten`), 화면에서는 그 위를 모자이크로 덮습니다(`src/Body.tsx`).

## 질환 글

두 종류이며, 어떤 글을 어디에 연결할지는 의료 전문가가 검수하지 않았습니다.

### 국가건강정보포털 글 (번호)

질병관리청 국가건강정보포털의 글이며 **공공누리 제4유형**(출처표시, 상업적 이용금지, 변경금지)입니다. 이 표시가 없는 글은 수집 단계에서 거부합니다.

- 문장을 요약하거나 고치지 않습니다. 그림과 동영상은 싣지 않고 원문으로 안내합니다.
- 연결할 글을 바꾸려면 `structures.ts`나 `links.json`에 글 번호를 넣고 `npm run articles`와 `npm test`를 실행합니다.

### 번역·요약 글 (영문 id)

영국 공공부문 정보를 한국어로 옮겨 요약했습니다. **Open Government Licence v3.0**이며, 원저작 기관의 약관에 따라 고친 글에는 기관 이름을 출처로 쓰지 않고 OGL 문구만 표시합니다. 이 글도 의료 검수를 받지 않았습니다. 약관: https://www.nhs.uk/our-policies/terms-and-conditions/

## 3D 모델 라이선스

`public/models/`의 모델은 **CC BY-NC-SA 4.0**이며 상업적으로 쓸 수 없습니다. 다시 배포할 때는 출처를 표시하고 같은 조건을 적용해야 합니다.

- BodyParts3D - The Database Center for Life Science - CC-BY-SA 2.1 Japan
- Z-Anatomy - The open source atlas of anatomy - CC-BY-SA 4.0
- Kidney - by lissiecowley - CC-BY-NC 4.0
- "Brainder" and "White matter" from the University of Washington (원본에 라이선스 표기 없음)
- GLB 변환본: https://github.com/nqwrc/3d-anatomy

- 피부: BodyParts3D 4.0 (CC BY 4.0). 다른 모델의 뼈대에 맞춰 변형했습니다.
- 여성 피부와 장기: Human Reference Atlas (HuBMAP) - CC BY 4.0. 같은 뼈대에 맞춰 변형했습니다.

변경 사항: 일부 구조물만 골라 구조물별로 병합하고, 잘못된 좌우 표시를 고치고, 삼각형 수를 줄이고, 색을 새로 지정했습니다. 원본 고지는 `public/models/LICENSE.txt`에 있습니다.
