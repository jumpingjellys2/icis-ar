# 아이시스 × 크니쁘니 AR (`icis-ar`)

`jumpingjellys2` GitHub Pages에 그대로 올릴 수 있는 **아이시스 300ml 핑크 뚜껑 QR × MindAR WebAR 데모**입니다.
빌드·서버가 필요 없는 순수 정적 파일(HTML/CSS/JS/이미지)입니다.

- 라이브 주소(배포 후): `https://jumpingjellys2.github.io/icis-ar/`
- 배포 레포: `jumpingjellys2/jumpingjellys2.github.io` (루트에 `icis-ar/` 폴더로 커밋 → Pages `main / (root)`)
- ⚠️ 기존 Pages(`winter-cabin/`, `lotte-runner/` 등)는 건드리지 않습니다.

## 파일 구성

| 파일 | 역할 | 크기(바이트) |
| --- | --- | ---: |
| `index.html` | 진입 게이트 + MindAR 뷰 + 간단 AR 포토 뷰 + 모달 | 20,736 |
| `style.css` | 페이지 스타일 · 애니메이션 (하늘/핑크 팔레트) | 26,428 |
| `app.js` | 화면 전환 · MindAR(3D 애니메이션) · 간단 AR 포토(드래그/핀치/캡처) | 44,912 |
| `targets.mind` | **MindAR 이미지 타깃 컴파일 결과** (공식 컴파일러로 생성) | 301,318 |
| `cap_marker.jpg` | 마커 원본: 300ml 핑크 뚜껑 QR 윗면 크롭 (414×348) | 43,361 |
| `sprite_heartbear.png` | 하트수달 (투명 PNG, 380×620) | 310,100 |
| `sprite_penguin.png` | 시원펭귄 (투명 PNG, 428×620) | 224,579 |
| `sprite_icisbear.png` | 아이시스곰 (투명 PNG, 415×620) | 301,105 |
| `face_heartbear.png` | 하트수달 썸네일 (220×220) | 72,358 |
| `face_penguin.png` | 시원펭귄 썸네일 (220×220) | 53,902 |
| `face_icisbear.png` | 아이시스곰 썸네일 (220×220) | 66,280 |
| `icis_logo.png` | 공식 `아이시스` 로고 누끼 (344×92) | 5,089 |
| `README.md` | 이 문서 | – |

## 화면 흐름

1. **첫 화면(진입 게이트)** — 공식 `아이시스` 로고 · **제품 필수표기사항(e-라벨)** 표 · **캐릭터 3종 선택**(하트수달 / 시원펭귄 / 아이시스곰, `localStorage`에 기억) · 큰 버튼 2개
   - `AR로 병 뚜껑 비추기 (MindAR)` → 핑크 뚜껑 QR(`targets.mind`) 이미지 트래킹
   - `간단 AR 포토로 보기` → 마커 없이 후면 카메라 위에 캐릭터를 띄워 촬영
2. **MindAR 모드** — A-Frame 1.5.0 + MindAR 1.2.5 (`mindar-image-aframe.prod.js`, CDN)
   - `targets.mind` 인식 시 선택한 캐릭터(`a-image` 투명 PNG)가 뚜껑 위로 팝업 → 둥실둥실 애니메이션 + 핑크 링 + canvas 말풍선 + 물방울(`a-sphere`) 이펙트
   - 상단 버튼: `←` · **`필수표기`** · **`캐릭터 바꾸기`** · **`칠성몰`**(부모님 확인 계산 통과 후 `https://mall.lottechilsung.co.kr/products?keyword=%EC%95%84%EC%9D%B4%EC%8B%9C%EC%8A%A4&page=1`)
   - 카메라 권한 거부/오류 시 안내 카드 (`다시 시도` / `간단 AR 포토로 보기` / `처음으로`)
   - `←`로 나가면 카메라 트랙을 정리하고, 다시 들어오면 정상 재시작
3. **간단 AR 포토 모드** — `getUserMedia({ video: { facingMode: 'environment' } })`
   - 후면 카메라 영상 위에 캐릭터 드래그 · 두 손가락 핀치 확대/축소(데스크톱은 휠)
   - `💧 물 주기` → 물방울 + 말풍선 문구 변경 / `찰칵!` → canvas 합성(영상 + 캐릭터 + 말풍선 + 물방울 + 워터마크) PNG 다운로드 + 결과 미리보기
   - 카메라가 없거나 권한을 거절해도 `배경으로 계속 체험하기`로 하늘 배경 위에서 체험·촬영 가능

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

```bash
# 예: jumpingjellys2.github.io 저장소 루트에 icis-ar/ 폴더를 그대로 올리기
git clone https://github.com/jumpingjellys2/jumpingjellys2.github.io.git
cp -r icis-ar jumpingjellys2.github.io/
cd jumpingjellys2.github.io && git add icis-ar && git commit -m "feat: 아이시스 × 크니쁘니 MindAR WebAR 데모 (icis-ar)" && git push
```

- GitHub Pages 설정: `main` 브랜치 `/ (root)` → `https://jumpingjellys2.github.io/icis-ar/`
- 배포 후: (1) 첫 화면 로고·e-라벨·캐릭터 3종 표시 (2) MindAR 모드에서 핑크 뚜껑 QR 인식 (3) 간단 AR 포토 모드 카메라·드래그·촬영 저장 확인

## 참고

- 외부 의존: A-Frame 1.5.0 (`https://aframe.io/releases/1.5.0/aframe.min.js`), MindAR 1.2.5 (`https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js`) — `index.html` `<head>`에서 `<a-scene>`보다 먼저(blocking) 로드해야 정상 동작합니다.
- e-라벨 표의 `수원지`·`무기물질 함량`은 시안용 표기 영역이며, 실제 출시 시 정확한 값으로 교체하면 됩니다.
- 카메라 영상은 기기 안에서만 처리되며 업로드·저장되지 않습니다.
