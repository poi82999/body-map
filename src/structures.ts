// 부위(region)를 이루는 근육·뼈·인대·장기 하나하나. 아픈 점 아래에 무엇이 있는지 보여줄 때 쓴다.
// [id, 원본 구조물 이름 정규식(부위 안에서 먼저 맞는 줄), 이름, 하는 일이나 위치, 관련 글]
// 글 번호는 국가건강정보포털, 글자는 src/data/guides.json의 글이다. 어느 글을 붙일지는 의료인이 검수하지 않았다.
export type DocId = number | string;
export type StructureRow = [id: string, match: RegExp, ko: string, note: string, docs: DocId[]];

export const STRUCTURES: Record<string, StructureRow[]> = {
  // ── 근육 ──
  'face-muscles': [
    ['temporalis', /^Temporalis/, '관자근(측두근)', '이를 꽉 물 때 관자놀이에서 움직입니다', ['tension-headache', 6974, 6973, 5830]],
    ['masseter', /masseter/, '깨물근(교근)', '음식을 씹고 이를 악뭅니다', [6974, 6973, 6320]],
    ['pterygoid', /pterygoid/, '날개근(익돌근)', '턱을 벌리고 좌우로 움직입니다', [6974, 6973]],
    ['frontalis', /^(Frontalis|Procerus|Corrugator)/, '이마근(전두근)', '눈썹을 올리고 찡그립니다', ['tension-headache', 1101, 5830]],
    ['occipitalis', /^(Occipitalis|Epicranial|Temporoparietalis)/, '뒤통수근과 머리덮개널힘줄', '두피를 앞뒤로 당깁니다', ['tension-headache', 5830]],
    ['orbicularis-oculi', /oculi/, '눈둘레근(안륜근)', '눈을 감습니다', ['blepharitis', 5265, 6275, 1201]],
    ['mouth', /./, '입·볼 주위 표정근', '웃고 말하고 볼을 움직입니다', ['trigeminal', 1201, 6276]],
  ],
  'neck-muscles': [
    ['scm', /^Sternocleido/, '목빗근(흉쇄유돌근)', '고개를 돌리고 옆으로 기울입니다', ['neck-pain', 'whiplash', 'tension-headache', 5865]],
    ['scalenes', /^Scalenus/, '목갈비근(사각근)', '목을 옆으로 굽히고 깊게 숨 쉴 때 갈비뼈를 올립니다', ['thoracic-outlet', 'neck-pain', 'whiplash']],
    ['levator-scapulae', /^Levator scapulae/, '어깨올림근(견갑거근)', '어깨뼈를 위로 으쓱 올립니다', ['neck-pain', 5972, 'whiplash']],
    ['suboccipital', /(Obliquus|Rectus).*capitis/, '뒤통수밑근(후두하근)', '머리와 목이 만나는 곳에서 고개를 미세하게 움직입니다', ['tension-headache', 'neck-pain', 5972, 'cervical-spondylosis']],
    ['splenius', /^Splenius/, '널판근(판상근)', '고개를 뒤로 젖히고 돌립니다', ['neck-pain', 'whiplash', 5972, 'tension-headache']],
    ['deep-neck-flexors', /^Longus/, '목긴근·머리긴근(경장근)', '목 앞 깊은 곳에서 고개를 숙입니다', ['whiplash', 5972, 'neck-pain']],
    ['neck-extensors', /capitis|colli/, '목 뒤 깊은 근육(목가시근 등)', '고개를 세우고 뒤로 젖힙니다', ['neck-pain', 5972, 'whiplash', 'cervical-spondylosis']],
    ['hyoid-muscles', /./, '목뿔뼈 주위 근육', '삼키고 말할 때 목 앞을 움직입니다', [5726, 'laryngitis', 5681]],
  ],
  'chest-muscles': [
    ['pec-major', /pectoralis major/, '큰가슴근(대흉근)', '팔을 앞으로 모으고 밉니다', ['muscle-strain', 5337, 'costochondritis', 5683]],
    ['pec-minor', /^Pectoralis minor/, '작은가슴근(소흉근)', '어깨뼈를 앞아래로 당깁니다', ['thoracic-outlet', 'muscle-strain', 5337]],
    ['subclavius', /^Subclavius/, '빗장밑근(쇄골하근)', '빗장뼈를 아래로 잡아 줍니다', ['thoracic-outlet', 'broken-collarbone']],
    ['serratus-anterior', /^Serratus anterior/, '앞톱니근(전거근)', '팔을 앞으로 내밀 때 어깨뼈를 갈비뼈에 붙입니다', ['muscle-strain', 'rib-injury']],
    ['intercostals', /./, '갈비사이근(늑간근)', '숨 쉴 때 갈비뼈를 움직입니다', ['muscle-strain', 'costochondritis', 'rib-injury', 'shingles', 5337]],
  ],
  diaphragm: [['diaphragm', /./, '가로막(횡격막)', '숨을 들이쉴 때 내려갑니다', [6252, 'hiatus-hernia']]],
  'abdominal-muscles': [
    ['rectus-abdominis', /^(Rectus|Pyramidalis)/, '배곧은근(복직근)', '윗몸을 일으킵니다', ['muscle-strain', 6866, 6971]],
    ['external-oblique', /^External/, '배바깥빗근(외복사근)', '몸통을 돌리고 옆으로 굽힙니다', ['muscle-strain', 6866, 'shingles']],
    ['internal-oblique', /^Internal/, '배속빗근(내복사근)', '몸통을 돌리고 옆으로 굽힙니다', ['muscle-strain', 6866]],
    ['transversus', /^Transversus/, '배가로근(복횡근)', '배를 안으로 조여 허리를 받칩니다', ['muscle-strain', 6866]],
    ['linea-alba', /./, '백색선(배 가운데 힘줄)', '좌우 배근육이 만나는 가운데 선입니다', [6866]],
  ],
  'back-muscles': [
    ['trapezius-upper', /^Descending part of trap/, '등세모근 윗부분(상부 승모근)', '어깨를 으쓱 올리고 고개를 젖힙니다', ['neck-pain', 'tension-headache', 5972, 'whiplash', 'muscle-strain', 5826]],
    ['trapezius-mid', /^Transverse part of trap/, '등세모근 가운데(중부 승모근)', '어깨뼈를 등 가운데로 모읍니다', ['neck-pain', 'muscle-strain', 5972, 5826]],
    ['trapezius-lower', /^Ascending part of trap/, '등세모근 아랫부분(하부 승모근)', '어깨뼈를 아래로 당깁니다', ['muscle-strain', 5972, 5826]],
    ['rhomboids', /^Rhomboid/, '마름근(능형근)', '어깨뼈를 등 가운데로 당깁니다', ['muscle-strain', 5972, 5826]],
    ['latissimus', /^Latissimus/, '넓은등근(광배근)', '팔을 아래·뒤로 당깁니다', ['muscle-strain', 3796]],
    ['quadratus-lumborum', /^Quadratus lumborum/, '허리네모근(요방형근)', '허리를 옆으로 굽히고 골반을 올립니다', [3796, 'muscle-strain', 6861]],
    ['multifidus', /^(Multifidus|Rotatores|Interspinales|.*intertransversarii)/, '뭇갈래근과 척추 사이 근육(다열근)', '척추뼈를 하나하나 잡아 줍니다', [3796, 'muscle-strain', 'spondylolisthesis', 4047]],
    ['iliocostalis', /^Iliocostalis/, '엉덩갈비근(장늑근, 척추세움근)', '허리와 등을 펴고 옆으로 굽힙니다', [3796, 'muscle-strain', 6985]],
    ['longissimus', /^(Longissimus|Spinalis|Semispinalis)/, '가장긴근·가시근(최장근, 척추세움근)', '허리와 등을 곧게 폅니다', [3796, 'muscle-strain', 6985]],
    ['serratus-posterior', /./, '뒤톱니근과 갈비올림근', '숨 쉴 때 갈비뼈를 움직입니다', ['muscle-strain', 'rib-injury', 5337]],
  ],
  'pelvic-floor': [
    ['anal-sphincter', /anal sphincter|Pubo-analis/, '항문조임근(괄약근)', '항문을 조입니다', ['anal-fissure', 5818, 6868, 6749, 5684]],
    ['levator-ani', /./, '골반바닥근육(항문올림근)', '방광과 곧창자를 아래에서 받칩니다', [5822, 'coccyx-pain', 'prostatitis', 5684]],
  ],
  'shoulder-muscles': [
    ['deltoid-front', /^Clavicular part/, '어깨세모근 앞쪽(전면 삼각근)', '팔을 앞으로 듭니다', ['shoulder-pain', 'shoulder-impingement', 'muscle-strain', 1567]],
    ['deltoid-side', /^Acromial part/, '어깨세모근 옆쪽(측면 삼각근)', '팔을 옆으로 듭니다', ['shoulder-impingement', 'shoulder-pain', 'bursitis', 1567, 'muscle-strain']],
    ['deltoid-back', /^Scapular spinal/, '어깨세모근 뒤쪽(후면 삼각근)', '팔을 뒤로 보냅니다', ['shoulder-pain', 'muscle-strain', 7004]],
    ['supraspinatus', /^Supraspinatus/, '가시위근(극상근, 돌림근띠)', '팔을 옆으로 들기 시작합니다', ['shoulder-impingement', 7004, 'tendonitis', 1567, 'shoulder-pain']],
    ['infraspinatus', /^Infraspinatus/, '가시아래근(극하근, 돌림근띠)', '팔을 바깥으로 돌립니다', [7004, 'tendonitis', 'shoulder-impingement', 'shoulder-pain']],
    ['subscapularis', /^Subscapularis/, '어깨밑근(견갑하근, 돌림근띠)', '팔을 안쪽으로 돌립니다', [7004, 1567, 'tendonitis', 'shoulder-pain']],
    ['teres-minor', /^Teres minor/, '작은원근(소원근, 돌림근띠)', '팔을 바깥으로 돌립니다', [7004, 'tendonitis', 'shoulder-pain']],
    ['teres-major', /^Teres major/, '큰원근(대원근)', '팔을 뒤·안쪽으로 당깁니다', ['muscle-strain', 'shoulder-pain']],
  ],
  'arm-muscles': [
    ['biceps', /biceps brachii/, '위팔두갈래근(이두근)', '팔꿈치를 굽히고 손바닥을 위로 돌립니다', ['tendonitis', 'muscle-strain', 'arm-pain', 7004]],
    ['brachialis', /^Brachialis/, '위팔근(상완근)', '팔꿈치를 굽힙니다', ['muscle-strain', 'arm-pain']],
    ['coracobrachialis', /^Coraco/, '부리위팔근(오훼완근)', '팔을 앞·안쪽으로 듭니다', ['muscle-strain', 'shoulder-pain']],
    ['triceps', /./, '위팔세갈래근(삼두근)', '팔꿈치를 폅니다', ['tendonitis', 'muscle-strain', 'bursitis', 'arm-pain']],
  ],
  'forearm-muscles': [
    ['wrist-extensors', /^(Extensor carpi radialis)/, '노쪽손목폄근(요측수근신근)', '손목을 뒤로 젖힙니다', ['tennis-elbow', 'rsi', 'tendonitis', 'muscle-strain']],
    ['brachioradialis', /^Brachioradialis/, '위팔노근(완요골근)', '엄지를 위로 한 채 팔꿈치를 굽힙니다', ['tennis-elbow', 'rsi', 'muscle-strain']],
    ['ecu', /extensor carpi ulnaris/, '자쪽손목폄근(척측수근신근)', '손목을 새끼손가락 쪽으로 젖힙니다', ['tendonitis', 'rsi', 6984]],
    ['finger-extensors', /^Extensor (digit|indicis)/, '손가락폄근(지신근)', '손가락을 폅니다', ['tennis-elbow', 'rsi', 6984, 'mallet-finger']],
    ['thumb-extensors', /^(Abductor pollicis longus|Extensor pollicis)/, '엄지폄근·긴엄지벌림근', '엄지를 펴고 벌립니다', [6984, 'rsi', 'tendonitis']],
    ['supinator', /^Supinator/, '손뒤침근(회외근)', '손바닥을 위로 돌립니다', ['tennis-elbow', 'rsi']],
    ['pronators', /[Pp]ronator/, '엎침근(회내근)', '손바닥을 아래로 돌립니다', ['rsi', 'muscle-strain', 'neuropathy']],
    ['wrist-flexors', /flexor carpi|^Flexor carpi|Palmaris/, '손목굽힘근(수근굴근)', '손목을 손바닥 쪽으로 굽힙니다', ['rsi', 'tendonitis', 'arm-pain', 'muscle-strain']],
    ['finger-flexors', /./, '손가락굽힘근(지굴근)', '손가락을 굽혀 물건을 쥡니다', ['rsi', 'trigger-finger', 6984, 6975]],
  ],
  'hand-muscles': [
    ['thenar', /pollicis/, '엄지두덩근육', '엄지를 굽히고 맞댑니다', [6975, 'rsi', 6984, 'trigger-finger']],
    ['hypothenar', /digiti minimi/, '새끼두덩근육', '새끼손가락을 움직입니다', ['rsi', 'neuropathy', 'dupuytren']],
    ['hand-interossei', /./, '손등·손바닥 사이근육(골간근, 벌레근)', '손가락을 벌리고 모읍니다', ['rsi', 'trigger-finger', 'dupuytren', 'neuropathy']],
  ],
  'gluteal-muscles': [
    ['gluteus-maximus', /^Gluteus maximus/, '큰볼기근(대둔근)', '계단을 오르고 일어설 때 다리를 뒤로 폅니다', ['muscle-strain', 'hip-pain', 3512, 'bursitis']],
    ['gluteus-medius', /^Gluteus medius/, '중간볼기근(중둔근)', '다리를 옆으로 벌리고 걸을 때 골반을 받칩니다', ['hip-pain', 'bursitis', 'tendonitis', 'muscle-strain']],
    ['gluteus-minimus', /^Gluteus minimus/, '작은볼기근(소둔근)', '다리를 옆으로 벌립니다', ['hip-pain', 'bursitis', 'tendonitis']],
    ['piriformis', /^Piriformis/, '궁둥구멍근(이상근)', '다리를 바깥으로 돌립니다', [3512, 'hip-pain', 'muscle-strain']],
    ['tfl', /^Tensor/, '넙다리근막긴장근(대퇴근막장근)', '다리를 앞·옆으로 듭니다', ['hip-pain', 'bursitis', 'muscle-strain']],
    ['iliopsoas', /^(Iliacus|Psoas)/, '엉덩허리근(장요근)', '무릎을 배 쪽으로 들어 올립니다', ['hip-pain', 'muscle-strain', 3796, 6866]],
    ['deep-rotators', /./, '엉덩이 깊은 돌림근(쌍동근, 폐쇄근 등)', '다리를 바깥으로 돌립니다', ['hip-pain', 3512]],
  ],
  'thigh-muscles': [
    ['rectus-femoris', /^Rectus femoris/, '넙다리곧은근(대퇴직근)', '무릎을 펴고 다리를 앞으로 듭니다', ['muscle-strain', 'leg-cramps', 7005]],
    ['vastus-lateralis', /^Vastus lateralis/, '가쪽넓은근(외측광근)', '무릎을 폅니다', ['muscle-strain', 'knee-pain', 'leg-cramps']],
    ['vastus-medialis', /^Vastus medialis/, '안쪽넓은근(내측광근)', '무릎을 끝까지 펴고 무릎뼈를 잡아 줍니다', ['muscle-strain', 'knee-pain', 'dislocated-kneecap']],
    ['vastus-intermedius', /^Vastus intermedius/, '중간넓은근(중간광근)', '무릎을 폅니다', ['muscle-strain', 'knee-pain']],
    ['biceps-femoris', /biceps femoris/, '넙다리두갈래근(대퇴이두근, 햄스트링)', '무릎을 굽히고 다리를 뒤로 보냅니다', ['hamstring', 3512, 'leg-cramps', 'muscle-strain']],
    ['semitendinosus', /^Semitendinosus/, '반힘줄근(반건양근, 햄스트링)', '무릎을 굽히고 다리를 뒤로 보냅니다', ['hamstring', 3512, 'leg-cramps', 'muscle-strain']],
    ['semimembranosus', /^Semimembranosus/, '반막근(반막양근, 햄스트링)', '무릎을 굽히고 다리를 뒤로 보냅니다', ['hamstring', 'bakers-cyst', 3512, 'leg-cramps']],
    ['sartorius', /^Sartorius/, '넙다리빗근(봉공근)', '다리를 꼬는 동작을 합니다', ['muscle-strain', 'hip-pain', 'knee-pain']],
    ['it-band', /^Iliotibial/, '엉덩정강띠(장경인대)', '허벅지 바깥쪽을 따라 무릎까지 이어지는 띠입니다', ['knee-pain', 'hip-pain', 'bursitis', 7005]],
    ['adductors', /./, '모음근(내전근)', '다리를 안쪽으로 모읍니다', ['muscle-strain', 'hip-pain', 6866, 7005]],
  ],
  'calf-muscles': [
    ['gastrocnemius-medial', /^Medial head of gastro/, '장딴지근 안쪽(내측 비복근)', '발끝으로 서고 땅을 찹니다', ['leg-cramps', 'muscle-strain', 5854, 5687, 'bakers-cyst']],
    ['gastrocnemius-lateral', /^Lateral head of gastro/, '장딴지근 바깥쪽(외측 비복근)', '발끝으로 서고 땅을 찹니다', ['leg-cramps', 'muscle-strain', 5854, 5687]],
    ['soleus', /^(Soleus|Plantaris)/, '가자미근', '서 있을 때 몸을 받치고 발끝으로 섭니다', ['leg-cramps', 'muscle-strain', 5854, 'compartment']],
    ['achilles', /^Calcaneal tendon/, '발꿈치힘줄(아킬레스건)', '장딴지 힘을 발꿈치로 전합니다', ['tendonitis', 'ankle-pain', 'heel-pain', 7002]],
    ['popliteus', /^Popliteus/, '오금근(슬와근)', '굽힌 무릎을 풀 때 씁니다', ['knee-pain', 'bakers-cyst', 'muscle-strain']],
    ['tibialis-anterior', /^Tibialis anterior/, '앞정강근(전경골근)', '발등을 들어 올립니다', ['shin-splints', 'compartment', 'foot-drop', 'muscle-strain']],
    ['tibialis-posterior', /^Tibialis posterior/, '뒤정강근(후경골근)', '발바닥 아치를 받치고 발을 안으로 돌립니다', ['shin-splints', 5840, 'tendonitis', 'ankle-pain']],
    ['toe-extensors', /[Ee]xtensor/, '긴발가락폄근(장지신근)', '발가락을 들어 올립니다', ['shin-splints', 'compartment', 'foot-drop', 'tendonitis']],
    ['fibularis', /^Fibularis/, '종아리근(비골근)', '발을 바깥으로 돌려 발목이 접질리지 않게 합니다', ['ankle-pain', 7002, 'tendonitis', 'compartment']],
    ['toe-flexors', /./, '긴발가락굽힘근(장지굴근)', '발가락을 굽힙니다', ['shin-splints', 'tendonitis', 'leg-cramps']],
  ],
  'foot-muscles': [
    ['plantar-fascia', /^Plantar aponeurosis/, '발바닥널힘줄(족저근막)', '발꿈치에서 발가락까지 발바닥 아치를 받칩니다', [5975, 'heel-pain', 5840]],
    ['big-toe-muscles', /hallucis/, '엄지발가락 근육', '엄지발가락을 움직이고 아치를 받칩니다', ['bunion', 5975, 5840, 'leg-cramps']],
    ['little-toe-muscles', /digiti minimi/, '새끼발가락 근육', '새끼발가락을 움직입니다', ['muscle-strain', 5691]],
    ['dorsal-foot', /^Extensor/, '발등의 짧은 폄근', '발가락을 들어 올립니다', ['tendonitis', 'muscle-strain', 'broken-toe']],
    ['sole-muscles', /./, '발바닥 근육', '발가락을 굽히고 아치를 받칩니다', [5975, 'mortons-neuroma', 'leg-cramps', 5840]],
  ],
  // ── 뼈와 관절 ──
  skull: [
    ['temporal-bone', /^(Temporal|Incus|Malleus|Stapes)/, '관자뼈와 귓속뼈(측두골)', '귀 안쪽 구조를 담고 있습니다', [5708, 3568, 6873, 5706, 5964, 5487]],
    ['nose', /nasal|Nasal|alar|Vomer/, '코뼈와 코연골', '콧등과 코 안쪽 벽입니다', [5488, 1101, 5703, 3768]],
    ['sinus', /ethmoid|Ethmoid|Sinus|Maxilla|Lacrimal|Palatine/, '위턱뼈와 코곁굴(부비동)', '볼과 이마 안쪽의 빈 공간입니다', [1101, 6320, 5703, 'trigeminal']],
    ['cheekbone', /^Zygomatic/, '광대뼈(관골)', '볼 위쪽의 튀어나온 뼈입니다', [1382, 1101, 'trigeminal']],
    ['cranium', /./, '머리덮개뼈(이마뼈, 마루뼈, 뒤통수뼈)', '뇌를 감쌉니다', [5864, 'tension-headache', 5463]],
  ],
  jaw: [
    ['teeth', /canine|incisor|molar/, '치아', '', [6320, 6891, 5716, 5709, 5714, 6704]],
    ['tmj', /ligament|temporomandibular/, '턱관절', '귀 바로 앞에서 턱을 여닫습니다', [6974, 6973]],
    ['mandible', /./, '아래턱뼈(하악골)', '', [6974, 5716, 6321, 5463]],
  ],
  larynx: [['larynx', /./, '후두·목뿔뼈', '목소리를 내고 숨길을 보호합니다', ['laryngitis', 5705, 1729, 5726, 5707, 5727, 'epiglottitis', 5314]]],
  'cervical-spine': [
    ['disc', /disc|Nucleus/, '목뼈 사이 디스크(추간판)', '목뼈 사이에서 충격을 줄입니다', [3348, 'cervical-spondylosis', 'neck-pain']],
    ['vertebra', /./, '목뼈(경추)', '', [5972, 'cervical-spondylosis', 3348, 'whiplash', 5849, 5850]],
  ],
  'thoracic-spine': [
    ['disc', /disc|Nucleus/, '등뼈 사이 디스크(추간판)', '등뼈 사이에서 충격을 줄입니다', [3348, 6985]],
    ['vertebra', /./, '등뼈(흉추)', '', [6987, 6986, 5833, 5849, 6555]],
  ],
  'lumbar-spine': [
    ['disc', /disc|Nucleus/, '허리뼈 사이 디스크(추간판)', '허리뼈 사이에서 충격을 줄입니다', [3348, 3512, 3796]],
    ['vertebra', /./, '허리뼈(요추)', '', [3796, 4047, 'spondylolisthesis', 5833, 5849, 6555]],
  ],
  ribs: [
    ['costal-cartilage', /^Costal/, '갈비연골(늑연골)', '갈비뼈와 복장뼈를 잇습니다', ['costochondritis', 'rib-injury', 5337]],
    ['sternum', /sternum|Xiphoid/, '복장뼈(흉골)', '가슴 한가운데 뼈입니다', ['costochondritis', 5337, 5494, 5463]],
    ['rib', /./, '갈비뼈(늑골)', '가슴 속 장기를 감쌉니다', ['rib-injury', 'costochondritis', 5337, 5463]],
  ],
  pelvis: [
    ['coccyx', /^Coccyx|Sacrococcygeal/, '꼬리뼈(미골)', '앉을 때 눌리는 척추 끝 뼈입니다', ['coccyx-pain', 6587, 5463]],
    ['sacrum', /^Sacrum/, '엉치뼈(천골)', '척추 아래쪽 넓은 뼈입니다', [3796, 6555, 3512, 5833]],
    ['si-joint', /sacro-iliac|Iliolumbar|Sacro/, '엉치엉덩관절(천장관절)', '척추와 골반이 만나는 곳입니다', [6555, 3796, 'hip-pain']],
    ['pubis', /pubic/i, '두덩결합(치골결합)', '골반 앞쪽 가운데입니다', ['hip-pain', 6866]],
    ['hip-bone', /./, '볼기뼈(골반뼈)', '', ['hip-pain', 5463, 5833]],
  ],
  shoulder: [
    ['clavicle', /^Clavicle/, '빗장뼈(쇄골)', '', ['broken-collarbone', 'thoracic-outlet', 5463]],
    ['scapula', /^Scapula/, '어깨뼈(견갑골)', '', ['shoulder-pain', 5463]],
    ['ac-joint', /cromioclavicular|Conoid|Trapezoid/, '봉우리빗장관절(견봉쇄골관절)', '어깨 맨 위에서 어깨뼈와 빗장뼈가 만납니다', [7004, 6876, 'shoulder-pain', 'shoulder-impingement']],
    ['sc-joint', /ternoclavicular|Interclavicular/, '복장빗장관절(흉쇄관절)', '빗장뼈 안쪽 끝입니다', [6876, 'broken-collarbone']],
    ['shoulder-joint', /./, '어깨관절(관절주머니와 인대)', '위팔뼈와 어깨뼈가 만납니다', [1567, 'dislocated-shoulder', 7004, 6876, 'septic-arthritis', 'shoulder-pain']],
  ],
  'upper-arm': [['humerus', /./, '위팔뼈(상완골)', '', ['broken-arm', 5463, 'dislocated-shoulder', 5290]]],
  elbow: [['elbow-joint', /./, '팔꿈치 관절과 인대', '', ['arm-pain', 'bursitis', 'tennis-elbow', 5441, 6556, 'septic-arthritis']]],
  forearm: [
    ['radius', /^Radius/, '노뼈(요골)', '엄지 쪽 아래팔뼈입니다', ['broken-arm', 5463, 'tennis-elbow']],
    ['ulna', /^Ulna/, '자뼈(척골)', '새끼손가락 쪽 아래팔뼈입니다', ['broken-arm', 5463, 'bursitis']],
    ['forearm-membrane', /./, '아래팔뼈 사이막', '노뼈와 자뼈를 잇습니다', ['broken-arm']],
  ],
  wrist: [
    ['scaphoid', /^Scaphoid/, '손배뼈(주상골)', '엄지 쪽 손목뼈입니다', ['broken-arm', 5463, 5441]],
    ['carpal-bones', /bone$/, '손목뼈(수근골)', '', ['broken-arm', 6876, 6556, 5463]],
    ['wrist-joint', /./, '손목 관절과 인대', '', [5441, 'ganglion', 6975, 6984, 6556, 'rsi']],
  ],
  hand: [
    ['thumb', /(first finger|First metacarpal)/, '엄지손가락뼈', '', ['broken-finger', 6876, 6984, 5441]],
    ['metacarpals', /metacarpal bone/, '손허리뼈(중수골)', '', ['broken-finger', 5463, 6556]],
    ['fingertips', /^Distal phalanx/, '손가락 끝마디뼈', '', ['mallet-finger', 'broken-finger', 6876]],
    ['fingers', /phalanx/, '손가락뼈', '', ['broken-finger', 'trigger-finger', 6556, 6876]],
    ['finger-joints', /./, '손가락 관절과 인대', '', [6556, 6876, 'trigger-finger', 5441, 'septic-arthritis']],
  ],
  hip: [['hip-joint', /./, '엉덩관절(고관절)', '넙다리뼈와 골반이 만납니다', ['hip-pain', 6876, 3467, 'broken-hip', 'bursitis', 'septic-arthritis', 6562]]],
  thigh: [['femur', /./, '넙다리뼈(대퇴골)', '', ['broken-leg', 5463, 5290]]],
  knee: [
    ['patella', /^Patella/, '무릎뼈(슬개골)', '', ['dislocated-kneecap', 'knee-pain', 6745, 'bursitis', 6746]],
    ['meniscus', /menisc/i, '반달연골(반월상 연골판)', '무릎 안에서 충격을 줄입니다', [6748, 6746, 5540, 'knee-pain']],
    ['cruciate', /cruciate/, '십자인대', '무릎이 앞뒤로 밀리지 않게 합니다', [6747, 7003, 6744]],
    ['mcl', /tibial collateral/, '안쪽곁인대(내측 측부인대)', '무릎 안쪽을 잡아 줍니다', [6747, 7003, 6744]],
    ['lcl', /[Ff]ibular collateral|fibular head|Popliteofibular|superior tibiofibular/, '가쪽곁인대(외측 측부인대)', '무릎 바깥쪽을 잡아 줍니다', [6747, 7003, 6744]],
    ['fat-pad', /fat pad/, '무릎아래지방체', '무릎뼈 아래쪽 쿠션입니다', ['knee-pain', 'bursitis']],
    ['knee-joint', /./, '무릎 관절주머니', '', [5540, 'knee-pain', 'bakers-cyst', 6732, 6556, 'septic-arthritis', 6445]],
  ],
  'lower-leg': [
    ['tibia', /^Tibia/, '정강뼈(경골)', '정강이 앞쪽에서 만져지는 뼈입니다', ['shin-splints', 'broken-leg', 5463, 5290]],
    ['fibula', /^Fibula/, '종아리뼈(비골)', '아래 끝이 바깥쪽 복사뼈입니다', ['broken-leg', 'broken-ankle', 5463]],
    ['leg-membrane', /./, '종아리뼈 사이막', '정강뼈와 종아리뼈를 잇습니다', ['broken-leg']],
  ],
  ankle: [
    ['calcaneus', /^Calcaneus/, '발꿈치뼈(종골)', '', ['heel-pain', 5975, 5463, 'bursitis']],
    ['talus', /^Talus/, '목말뼈(거골)', '발목 관절을 이루는 뼈입니다', ['broken-ankle', 'ankle-pain', 6876]],
    ['syndesmosis', /tibiofibular/, '정강종아리인대', '발목 위에서 두 뼈를 묶습니다', [7002, 5441, 'broken-ankle']],
    ['ankle-ligaments', /./, '발목 인대', '접질릴 때 다치기 쉽습니다', [7002, 5441, 'ankle-pain', 'broken-ankle']],
  ],
  foot: [
    ['big-toe', /first finger|First metatarsal|great toe|esamoid/, '엄지발가락뼈와 관절', '', ['bunion', 6732, 'broken-toe', 6877]],
    ['metatarsals', /[Mm]etatarsal bone/, '발허리뼈(중족골)', '', ['mortons-neuroma', 5463, 6732]],
    ['toes', /phalanx|interphalangeal/, '발가락뼈와 관절', '', ['broken-toe', 5691, 6877, 6556]],
    ['mtp-joints', /metatarsophalangeal|Deep transverse/, '발허리발가락관절', '발 앞쪽 볼록한 곳입니다', ['mortons-neuroma', 6732, 6556, 5691]],
    ['tarsals', /bone$/, '발목뼈(족근골)', '발등 안쪽의 뼈들입니다', [5840, 5463, 6876]],
    ['foot-ligaments', /./, '발등·발바닥 인대', '', [5441, 5840, 5975]],
  ],
  // ── 장기 ──
  brain: [
    ['cerebellum', /^(?!.*parietal).*([Ll]obul|vermis|cerebell|Flocculus|Culmen|Declive)/, '소뇌', '균형과 움직임을 조절합니다', [6550, 5495, 'brain-tumour']],
    ['brainstem', /^(Medulla|Midbrain|Pons)/, '뇌줄기(뇌간)', '숨과 맥박을 조절합니다', [5495, 6550, 'ms']],
    ['cerebrum', /./, '대뇌', '생각하고 느끼고 움직임을 명령합니다', [5495, 2607, 5830, 6557, 5963, 5284, 'encephalitis', 'brain-tumour', 5961, 'cluster-headache']],
  ],
  eye: [['eye', /./, '눈', '', [6983, 5846, 6690, 5270, 5266, 6773, 6769, 5265, 'blepharitis', 1362, 1404]]],
  thyroid: [['thyroid', /./, '갑상샘·부갑상샘', '몸의 대사와 칼슘을 조절하는 호르몬을 만듭니다', [1322, 6683, 1831, 5810, 'goitre', 5242]]],
  heart: [
    ['coronary', /artery|vein|sinus/, '관상동맥과 심장 혈관', '심장 근육에 피를 보냅니다', [6566, 6770, 6774]],
    ['heart', /./, '심장', '온몸에 피를 보냅니다', [6770, 6566, 'afib', 'svt', 1102, 3828, 2967, 'cardiomyopathy', 6771, 6]],
  ],
  aorta: [['aorta', /./, '대동맥', '심장에서 나가는 가장 큰 혈관입니다', [5856, 6864, 6774, 6765]]],
  lungs: [
    ['pulmonary-vessels', /pulmonary|Pulmonary/, '폐동맥', '심장에서 폐로 피를 보냅니다', [6540]],
    ['lung', /./, '폐(허파)', '', [5249, 6976, 6854, 6540, 6561, 6536, 'ipf', 'sarcoidosis', 6847, 6529]],
  ],
  airway: [['airway', /./, '기관·기관지', '코와 입에서 폐로 공기가 지나갑니다', [5423, 6253, 6784, 3547, 6554, 6543, 5232]]],
  esophagus: [['esophagus', /./, '식도', '음식이 위로 내려가는 길입니다', [2057, 'hiatus-hernia', 5848, 'achalasia', 2552, 5314]]],
  stomach: [['stomach', /./, '위', '', [6777, 6708, 6887, 'gastroparesis', 'hiatus-hernia', 6888, 6256, 5804]]],
  liver: [['liver', /./, '간', '', [6553, 6673, 5310, 6560, 1241, 6897, 6585, 6294, 5462]]],
  gallbladder: [['gallbladder', /./, '쓸개와 담관', '쓸개즙을 모았다가 내보냅니다', [6735, 5820, 5821, 6298, 5462]]],
  pancreas: [['pancreas', /./, '이자(췌장)', '소화액과 인슐린을 만듭니다', [5248, 5305]]],
  spleen: [['spleen', /./, '지라(비장)', '왼쪽 갈비뼈 뒤에서 피를 거릅니다', ['spleen', 5236]]],
  'small-intestine': [
    ['duodenum', /^Duodenum/, '샘창자(십이지장)', '위 바로 다음 창자입니다', [6708, 6735]],
    ['small-intestine', /./, '작은창자(소장)', '', [6756, 5280, 5239, 'crohns', 'lactose', 'coeliac', 6865, 5682, 'peritonitis']],
  ],
  'large-intestine': [
    ['colon', /./, '큰창자(대장)', '', [5250, 5827, 6967, 3447, 5800, 'crohns', 6531, 5341, 'peritonitis']],
  ],
  appendix: [['appendix', /./, '막창자꼬리(충수)', '', [5318, 'peritonitis']]],
  kidney: [
    ['ureter', /^(Ureter|Renal pelvis)/, '요관과 콩팥깔때기', '콩팥에서 방광으로 소변이 내려갑니다', [6861, 6674, 'kidney-infection']],
    ['kidney', /./, '콩팥(신장)', '', ['kidney-infection', 6861, 6674, 5457, 6541, 'polycystic-kidney', 6712]],
  ],
  adrenal: [['adrenal', /./, '부신', '콩팥 위에서 호르몬을 만듭니다', [5257, 6857, 'cushings']]],
  bladder: [
    ['urethra', /^Urethra/, '요도(남성)', '방광에서 몸 밖으로 소변이 나갑니다', [6674, 6272, 'prostatitis']],
    ['bladder', /./, '방광', '소변을 모읍니다', [5968, 6674, 5822, 6272]],
  ],
  prostate: [['prostate', /./, '전립샘과 정낭', '방광 바로 아래에 있습니다', ['prostatitis', 6889, 6272]]],
  testis: [['testis', /./, '고환과 부고환', '', ['testicle-pain', 1741, 2055, 5479, 6757, 5364]]],
  // 여성 모델에만 있는 장기 (scripts/build-female.mjs)
  uterus: [['uterus', /./, '자궁', '방광과 곧창자 사이에 있습니다', [5698, 6190, 6283, 6386, 2587, 6613, 5960, 5701, 6685]]],
  ovary: [
    ['ovary', /ovary/, '난소', '난자와 여성호르몬을 만듭니다', [5697, 5971, 6283, 2727, 5413, 6687]],
    ['tube', /./, '나팔관(자궁관)', '난소와 자궁을 잇습니다', [2727, 6283, 5429]],
  ],
  breast: [['breast', /./, '유방(젖샘)', '큰가슴근 앞에 있습니다', [5683, 5686, 5680, 5685]]],
};

export const structureOf = (region: string, name: string) => STRUCTURES[region]?.find((r) => r[1].test(name));
export const structureById = (region: string, id: string) => STRUCTURES[region]?.find((r) => r[0] === id);

/** 피부는 어디를 짚어도 맨 위에 있다. */
export const SKIN_DOCS: DocId[] = ['shingles', 5238, 6493];
/** 어느 근육이 아파도 볼 만한 글 */
export const MUSCLE_DOCS: DocId[] = ['muscle-strain', 5441, 5826, 'polymyalgia', 'myositis', 6722];

export type Sex = 'm' | 'f';
/** 한쪽 성별의 모델에만 보이는 구조물. 부위 전체가 그런 것은 regions.ts의 sex에 적는다. */
export const STRUCT_SEX: Record<string, Sex> = { 'bladder/urethra': 'm' };
/** 한쪽 성별에만 해당하는 글 */
const DOC_SEX = new Map<DocId, Sex>([
  ...(['prostatitis', 'testicle-pain', 6889, 5824, 1741, 2055, 5479, 6757, 5364, 3012] as DocId[]).map((d) => [d, 'm'] as const),
  ...([5698, 6190, 6386, 6283, 2587, 6613, 5960, 5701, 6685, 5697, 5971, 2727, 5413, 6687, 5680, 5683, 5685, 5686] as DocId[]).map((d) => [d, 'f'] as const),
]);
export const fits = (doc: DocId, sex: Sex) => (DOC_SEX.get(doc) ?? sex) === sex;
