# 아이시스 × 크니쁘니 AR (`icis-ar`)

`jumpingjellys2` GitHub Pages에 그대로 올릴 수 있는 **아이시스 300ml 핑크 뚜껑 QR × MindAR WebAR 데모**입니다.
빌드·서버가 필요 없는 순수 정적 파일(HTML/CSS/JS/이미지)이고, MindAR 씬의 캐릭터는 외부 `.glb` 없이
**A-Frame/Three.js 인라인 3D 입체 모델**로 만들어져 어느 각도에서 돌려 봐도 통통하게 보입니다.

- 라이브 주소: `https://jumpingjellys2.github.io/icis-ar/`
- 배포 레포: `jumpingjellys2/icis-ar` — **`main` 브랜치 `/ (root)`** (이 저장소 루트가 그대로 Pages로 배포됩니다)

## 파일 구성

| 파일 | 역할 | 크기(바이트) |
| --- | --- | ---: |
| `index.html` | 진입 게이트 + MindAR 뷰(조명·3D 캐릭터 엔티티) + 간단 AR 포토 뷰 + 모달 | 21,425 |
| `style.css` | 페이지 스타일 · 애니메이션 (하늘/핑크 팔레트) | 26,859 |
| `app.js` | 화면 전환 · 3D 캐릭터 빌더/애니메이션 · MindAR · 간단 AR 포토(드래그/핀치/캡처) | 73,824 |
| `targets.mind` | **MindAR 이미지 타깃 컴파일 결과** (공식 컴파일러로 생성) | 301,318 |
| `cap_marker.jpg` | 마커 원본: 300ml 핑크 뚜껑 QR 윗면 크롭 (414×348) | 43,361 |
| `sprite_heartbear.png` | 하트수달 (투명 PNG, 380×620 · 게이트/간단 AR 포토용) | 310,100 |
| `sprite_penguin.png` | 시원펭귄 (투명 PNG, 428×620 · 게이트/간단 AR 포토용) | 224,579 |
| `sprite_icisbear.png` | 아이시스곰 (투명 PNG, 415×620 · 게이트/간단 AR 포토용) | 301,105 |
| `face_heartbear.png` | 하트수달 썸네일 (220×220) | 72,358 |
| `face_penguin.png` | 시원펭귄 썸네일 (220×220) | 53,902 |
| `face_icisbear.png` | 아이시스곰 썸네일 (220×220) | 66,280 |
| `icis_logo.png` | 공식 `아이시스` 로고 누끼 (344×92) | 5,089 |
| `README.md` | 이 문서 | – |

## 화면 흐름

1. **첫 화면(진입 게이트)** — 공식 `아이시스` 로고 · **제품 필수표기사항(e-라벨)** 표 · **캐릭터 3종 선택**(하트수달 / 시원펭귄 / 아이시스곰, `localStorage`에 기억) · 큰 버튼 2개
   - `AR로 병 뚜껑 비추기 (MindAR)` → 핑크 뚜껑 QR(`targets.mind`) 이미지 트래킹
   - `간단 AR 포토로 보기` → 마커 없이 후면 카메라 위에 캐릭터를 띄워 촬영 (기존 2D 스프라이트 그대로)
2. **MindAR 모드** — A-Frame 1.5.0 + MindAR 1.2.5 (`mindar-image-aframe.prod.js`, CDN)
   - `targets.mind` 인식 시 선택한 캐릭터가 **진짜 3D 입체 모델**로 뚜껑 위에 뿅 팝업 → 둥실둥실 숨쉬기 + 아주 부드러운 좌우 까딱임 + 주변 3D 물방울 파티클 + 핑크 링 + canvas 말풍선
   - **손가락으로 좌우 드래그 → 360° 회전**, 위아래 드래그 → 위/아래에서 보기 (드래그한 각도는 잠시 유지 후 천천히 원래 자세로 복귀)
   - 상단 버튼: `←` · **`필수표기`** · **`캐릭터 바꾸기`**(3D 모델 실시간 전환) · **`칠성몰`**(부모님 확인 계산 통과 후 `https://mall.lottechilsung.co.kr/products?keyword=%EC%95%84%EC%9D%B4%EC%8B%9C%EC%8A%A4&page=1`)
   - 카메라 권한 거부/오류 시 안내 카드 (`다시 시도` / `간단 AR 포토로 보기` / `처음으로`)
   - `←`로 나가면 카메라 트랙을 정리하고, 다시 들어오면 정상 재시작
3. **간단 AR 포토 모드** — `getUserMedia({ video: { facingMode: 'environment' } })`
   - 후면 카메라 영상 위에 캐릭터 드래그 · 두 손가락 핀치 확대/축소(데스크톱은 휠)
   - `💧 물 주기` → 물방울 + 말풍선 문구 변경 / `찰칵!` → canvas 합성(영상 + 캐릭터 + 말풍선 + 물방울 + 워터마크) PNG 다운로드 + 결과 미리보기
   - 카메라가 없거나 권한을 거절해도 `배경으로 계속 체험하기`로 하늘 배경 위에서 체험·촬영 가능

## 3D 캐릭터 구성 (MindAR 씬 · `app.js`의 `D3` 빌더 + `icis-char3d` 컴포넌트)

- 외부 모델 파일 없이 `THREE.SphereGeometry / CapsuleGeometry / TorusGeometry / LatheGeometry / ExtrudeGeometry / OctahedronGeometry`를 조합해 인라인 생성 (로딩 지연 없음)
- **디자인 원칙**: 이름은 `하트수달` · `시원펭귄` · `아이시스곰`, 머리 위 핑크 뚜껑 모자 없음, 덜 반짝이는 보송보송 매트 파스텔 (`MeshStandardMaterial`, `metalness: 0`, `roughness: 0.88~0.96`, `shader: standard`) + 연한 파스텔 아웃라인(실루엣 셸)
- **조명**: `ambient` + `hemisphere` + 은은한 `directional` 1개 (씬 안 `arLightAmbient / arLightHemi / arLightDir`)
- **공통 애니메이션**: 발밑 기준 뿅 팝업(뒤에서 앞으로 0.10 상승) · 둥실둥실 상하 + 숨쉬기 스케일 · `±17°` 아주 부드러운 좌우 까딱임 · 드래그 360° 회전(세로 드래그로 위/아래 시점)

| 캐릭터 | 3D 모델 주요 파츠 |
| --- | --- |
| **하트수달** (`heartbear`) | 크림 매트 통통 배 모양 몸통(Lathe) · 둥근 머리 · 작은 귀 + 핑크 속귀 · 감은 눈(`∪ ∪` 아치) · 흰 주둥이 + 연갈색 코 + `ω` 미소 · 연핑크 볼터치 · 하늘색 목도리(torus + 매듭 + 늘어진 꼬리 + 술 4개 + 물방울 참) · 양팔로 안은 **입체 핑크 하트(ExtrudeGeometry + 베벨)** (두근두근 펄스) · 발 · 옆/뒤에서 보이는 수달 꼬리 |
| **시원펭귄** (`penguin`) | 스카이블루 매트 달걀형 몸통(Lathe) · 살짝 앞으로 볼록한 흰 배 · 흰 얼굴 마스크 · 감은 눈(`— —`) · **노란 3D 다이아 부리**(Octahedron) · 연핑크 볼터치 · 양쪽 3D 날개(살짝 펄럭) · 발(3개 발가락 스캘럽) · **핑크·화이트 줄무늬 3D 목도리**(torus 캔버스 텍스처 + 줄무늬 꼬리 + 술) · 꼬리깃 |
| **아이시스곰** (`icisbear`) | 크림 땅콩형 매트 몸통(Lathe) · 둥근 머리 · 작은 귀 · 콩알 눈(`· ·`) · 갈색 타원 코 · 연핑크 볼터치 · **하늘색 3D 티셔츠**(몸통을 감싸는 회전체 + 밑단 롤) + 앞면 `Icis` 핑크 로고 캔버스 텍스트를 셔츠 곡면을 따라 휘는 패치로 부착 · 팔(살짝 까딱) · 발 · 꼬리 |

## `targets.mind` 컴파일 정보

- 도구: MindAR 공식 **Image Targets Compiler** — <https://hiukim.github.io/mind-ar-js-doc/tools/compile/>
- 입력: `cap_marker.jpg` (414×348) → 업로드 → Start → `Download compiled`
- 출력: `targets.mind` **301,318 바이트** (SHA-256 `e4637dced361a198e1cac054f124c6bc57946a63c14af593a64fb910dc120084`)
- 내용 검증: MessagePack 헤더 `{ v: 2, dataList: [ { targetImage: { width: 414, height: 348 }, trackingData: [...] } ] }` — 타깃 1개(핑크 뚜껑 크롭)
- 마커 이미지를 바꾸면 같은 컴파일러에서 다시 컴파일해 `targets.mind`를 덮어쓰면 됩니다.

## 로컬 미리보기

카메라(`getUserMedia`)는 **HTTPS 또는 localhost**에서만 동작합니다.

```bash
cd icis-ar
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기 (모바일 실기기는 HTTPS 배포 주소에서 테스트)
```

## 배포

이 저장소(`jumpingjellys2/icis-ar`)의 **`main` 브랜치 루트**가 곧 배포본입니다. 수정 후 커밋·푸시만 하면 됩니다.

```bash
cd icis-ar
git add -A && git commit -m "feat: ..." && git push origin main
```

- GitHub Pages 설정: `jumpingjellys2/icis-ar` → Settings → Pages `main` 브랜치 `/ (root)`
- 배포 후: (1) 첫 화면 로고·e-라벨·캐릭터 3종 표시 (2) MindAR 모드에서 핑크 뚜껑 QR 인식 → 3D 캐릭터 팝업·드래그 360° 회전·캐릭터 바꾸기 (3) 간단 AR 포토 모드 카메라·드래그·촬영 저장 확인

## 참고

- 외부 의존: A-Frame 1.5.0 (`https://aframe.io/releases/1.5.0/aframe.min.js`), MindAR 1.2.5 (`https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js`) — `index.html` `<head>`에서 `<a-scene>`보다 먼저(blocking) 로드해야 정상 동작합니다.
- e-라벨 표의 `수원지`·`무기물질 함량`은 시안용 표기 영역이며, 실제 출시 시 정확한 값으로 교체하면 됩니다.
- 카메라 영상은 기기 안에서만 처리되며 업로드·저장되지 않습니다.
