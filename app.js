/* ============================================================
   아이시스 × 크니쁘니 AR · app.js
   ------------------------------------------------------------
   · 첫 화면(게이트) : 공식 로고 · e-라벨 · 캐릭터 3종 선택 · 모드 2개
   · MindAR 모드     : targets.mind (핑크 뚜껑 QR) 이미지 트래킹 + A-Frame
   · 간단 AR 포토    : getUserMedia 후면 카메라 + 드래그/핀치 확대 +
                       말풍선 · 물 주기 · canvas 합성 캡처 저장
   ============================================================ */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1. 설정
     ------------------------------------------------------------------ */
  var MALL_URL = 'https://mall.lottechilsung.co.kr/products?keyword=%EC%95%84%EC%9D%B4%EC%8B%9C%EC%8A%A4&page=1';
  var STORAGE_KEY = 'icis_ar_char_v1';
  var FONT_STACK = '"Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Malgun Gothic", "Segoe UI", sans-serif';

  // 캐릭터 3종 (2D 노캡 최종본 · 비율은 PNG 실제 크기와 1:1)
  var CHARS = {
    heartbear: {
      id: 'heartbear', name: '하트수달', tag: '하트 뿅!',
      face: 'face_heartbear.png', sprite: 'sprite_heartbear.png',
      w: 380, h: 620, accent: '#F86AA6',
      lines: ['하트 뿅!', '물 한 모금?', '촉촉해~', '같이 마셔!']
    },
    penguin: {
      id: 'penguin', name: '시원펭귄', tag: '시원~!',
      face: 'face_penguin.png', sprite: 'sprite_penguin.png',
      w: 428, h: 620, accent: '#2FA9EC',
      lines: ['시원~!', '꿀꺽꿀꺽', '쑥쑥 커요!', '반가워!']
    },
    icisbear: {
      id: 'icisbear', name: '아이시스곰', tag: '아이시스!',
      face: 'face_icisbear.png', sprite: 'sprite_icisbear.png',
      w: 415, h: 620, accent: '#F86AA6',
      lines: ['아이시스!', '같이 놀자!', '시원한 물!', '안녕!']
    }
  };
  var CHAR_IDS = ['heartbear', 'penguin', 'icisbear'];

  // MindAR 씬 좌표 (targets.mind 기준: 마커 가로 = 1 단위)
  var AR_CHAR_H = 0.60;
  var AR_CHAR_BASE_Y = 0.70;   // 0.40(뚜껑 윗변) + 0.30(높이의 절반)
  var AR_BUBBLE_BASE_Y = 1.16;

  /* ------------------------------------------------------------------
     2. 상태
     ------------------------------------------------------------------ */
  var state = {
    char: 'heartbear',
    mode: 'gate',      // 'gate' | 'mind' | 'photo'
    gateScroll: 0,
    bubbleLine: 0
  };

  // A-Frame 씬(3D) 애니메이션 공유 상태
  var arAnim = { found: false, popAt: -1, t0: 0 };

  // MindAR 참조
  var arSceneReady = false;
  var arScene = null;
  var arSystem = null;
  var arTarget = null;
  var arCharEl = null;
  var arBubbleEl = null;
  var mindStarted = false;
  var mindRunning = false;
  var mindBubbleTimer = null;
  var mindLastBubbleAt = 0;

  // 간단 AR 포토 상태
  var photoStream = null;
  var photoState = { cameraOn: false, fx: 0.5, fy: 0.56, scale: 1, lineIdx: 0 };
  var photoPointers = new Map();
  var photoDrag = null;
  var photoPinch = null;
  var photoLastShotUrl = null;
  var photoImages = {};

  // 기타
  var toastTimer = null;
  var parentAnswer = 0;

  /* ------------------------------------------------------------------
     3. 작은 유틸
     ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function timestamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  function loadChar() {
    try {
      var v = localStorage.getItem(STORAGE_KEY);
      if (v && CHARS[v]) return v;
    } catch (e) {}
    return 'heartbear';
  }

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }

  /* ------------------------------------------------------------------
     4. 화면 전환
     ------------------------------------------------------------------ */
  function showView(name) {
    var views = { gate: $('gate'), mind: $('mindView'), photo: $('photoView') };
    Object.keys(views).forEach(function (k) {
      if (views[k]) views[k].hidden = (k !== name);
    });
    document.documentElement.classList.toggle('in-ar', name !== 'gate');
    document.body.setAttribute('data-mode', name);
    state.mode = name;
  }

  function enterFromGate() {
    if (state.mode === 'gate') state.gateScroll = window.scrollY || window.pageYOffset || 0;
  }

  function backToGate() {
    showView('gate');
    requestAnimationFrame(function () {
      try { window.scrollTo(0, state.gateScroll); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------------
     5. 캐릭터 선택 (게이트 · 교체 시트 · AR 공통)
     ------------------------------------------------------------------ */
  function pickChar(id, opts) {
    opts = opts || {};
    if (!CHARS[id]) return;
    var changed = state.char !== id;
    state.char = id;
    try { localStorage.setItem(STORAGE_KEY, id); } catch (e) {}
    var c = CHARS[id];

    $$('#charGrid .char-card, #swapGrid .char-card').forEach(function (btn) {
      btn.setAttribute('aria-checked', btn.getAttribute('data-char') === id ? 'true' : 'false');
    });

    // 게이트 히어로 미리보기
    var sprite = $('gateSprite');
    if (sprite) { sprite.src = c.sprite; sprite.alt = c.name; }
    var bub = $('gateBubble');
    if (bub) {
      bub.textContent = c.lines[0];
      bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
    }

    // MindAR 캐릭터
    if (arCharEl) applyArChar(id, { lineIdx: 0 });
    if (state.mode === 'mind' && arAnim.found) setMindScanUI('found');

    // 간단 AR 포토 캐릭터
    if (state.mode === 'photo') {
      photoState.lineIdx = 0;
      applyCharToPhoto();
    }

    if (changed && opts.announce) toast(c.name + '으로 바꿨어요!');
  }

  /* ------------------------------------------------------------------
     6. 모달 (필수표기 · 캐릭터 바꾸기 · 부모님 확인 → 칠성몰)
     ------------------------------------------------------------------ */
  function openModal(id) {
    var m = $(id);
    if (!m) return;
    m.hidden = false;
  }
  function closeModal(id) {
    var m = $(id);
    if (!m) return;
    m.hidden = true;
  }

  function openLabelModal() { openModal('labelModal'); }

  function openSwapModal() { openModal('swapModal'); }

  function openParentModal() {
    var a = 2 + Math.floor(Math.random() * 8);   // 2 ~ 9
    var b = 2 + Math.floor(Math.random() * 8);
    parentAnswer = a + b;

    $('parentQuestion').textContent = a + ' + ' + b + ' = ?';

    // 정답 1개 + 오답 2개
    var opts = [parentAnswer];
    while (opts.length < 3) {
      var cand = parentAnswer + (Math.floor(Math.random() * 9) - 4);
      if (cand > 0 && opts.indexOf(cand) === -1) opts.push(cand);
    }
    opts.sort(function () { return Math.random() - 0.5; });

    var box = $('parentOpts');
    box.innerHTML = '';
    opts.forEach(function (n) {
      var b2 = document.createElement('button');
      b2.type = 'button';
      b2.className = 'parent-opt';
      b2.textContent = String(n);
      b2.addEventListener('click', function () { onParentAnswer(b2, n); });
      box.appendChild(b2);
    });

    var msg = $('parentMsg');
    msg.textContent = '';
    msg.style.color = '#D24C4C';
    $('parentQuiz').hidden = false;
    $('parentDone').hidden = true;
    $('parentMallLink').href = MALL_URL;
    openModal('parentModal');
  }

  function onParentAnswer(btn, n) {
    var msg = $('parentMsg');
    $$('#parentOpts .parent-opt').forEach(function (b) { b.classList.remove('wrong', 'right'); });
    if (n === parentAnswer) {
      btn.classList.add('right');
      msg.style.color = '#12825B';
      msg.textContent = '정답이에요! 부모님 확인 완료 🎉';
      $('parentQuiz').hidden = true;
      $('parentDone').hidden = false;
      // 부모님 확인을 통과한 같은 탭(제스처) 안에서 칠성몰 새 창 열기
      try { window.open(MALL_URL, '_blank', 'noopener,noreferrer'); } catch (e) {}
    } else {
      void btn.offsetWidth;
      btn.classList.add('wrong');
      msg.style.color = '#D24C4C';
      msg.textContent = '아까워요! 다시 계산해 볼까요?';
    }
  }

  /* ------------------------------------------------------------------
     7. MindAR (A-Frame) 커스텀 컴포넌트
        · icis-anim : 뚜껑이 잡히면 캐릭터 팝업 + 둥실둥실 + 말풍선 + 물방울
     ------------------------------------------------------------------ */
  function easeOutBack(t) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function registerAframeComponents() {
    if (!window.AFRAME || AFRAME.components['icis-anim']) return;

    AFRAME.registerComponent('icis-anim', {
      schema: {
        kind: { default: 'char' },
        baseY: { default: AR_CHAR_BASE_Y },
        baseZ: { default: 0.02 },
        amp: { default: 0.024 },
        speed: { default: 2.1 },
        phase: { default: 0 }
      },
      init: function () {
        this.kind = this.data.kind;
        this.el.object3D.visible = false;
      },
      tick: function () {
        var now = performance.now();
        var o = this.el.object3D;
        var k = this.kind;
        var t = (now - arAnim.t0) / 1000;

        if (k === 'char') {
          if (!arAnim.found) { o.visible = false; return; }
          o.visible = true;
          var e = arAnim.popAt >= 0 ? Math.min(1, (now - arAnim.popAt) / 620) : 0;
          o.scale.setScalar(Math.max(0.001, easeOutBack(e)));
          var bob = Math.sin(t * this.data.speed + 0.4) * this.data.amp;
          var rise = -(1 - easeOutCubic(e)) * 0.09;
          o.position.set(0, this.data.baseY + bob + rise, this.data.baseZ);
          o.rotation.z = Math.sin(t * 1.5) * 0.055 * e;
          return;
        }

        if (k === 'bubble') {
          if (!arAnim.found || arAnim.popAt < 0) { o.visible = false; return; }
          var eb = Math.min(1, Math.max(0, (now - arAnim.popAt - 240) / 420));
          if (eb <= 0) { o.visible = false; return; }
          o.visible = true;
          o.scale.setScalar(Math.max(0.001, easeOutBack(eb)));
          o.position.set(0, this.data.baseY + Math.sin(t * this.data.speed + 1.1) * 0.012, this.data.baseZ);
          return;
        }

        if (k === 'ring') {
          if (!arAnim.found) { o.visible = false; return; }
          o.visible = true;
          var er = arAnim.popAt >= 0 ? Math.min(1, (now - arAnim.popAt) / 500) : 0;
          var rs = (0.72 + 0.28 * easeOutCubic(er)) * (1 + 0.035 * Math.sin(t * 2.8));
          o.scale.set(rs, rs, 1);
          o.rotation.z = t * 0.25;
          return;
        }

        if (k === 'drop') {
          if (!arAnim.found) { o.visible = false; return; }
          o.visible = true;
          var period = 2.6;
          var ph = ((t / period) + this.data.phase) % 1;          // 0 → 1 반복
          var side = this.data.phase < 0.5 ? -1 : 1;
          var baseX = side * (0.13 + 0.26 * ((this.data.phase * 7) % 1));
          var x = baseX + Math.sin(t * 1.9 + this.data.phase * 9) * 0.03;
          var y = 0.40 + ph * 0.80;
          var sc = Math.sin(Math.PI * ph);                        // 0 → 1 → 0
          o.position.set(x, y, 0.0);
          o.scale.setScalar(Math.max(0.001, 0.45 + 0.85 * sc) * (0.8 + 0.5 * ((this.data.phase * 13) % 1)));
          return;
        }
      }
    });
  }

  /* ---------- 말풍선 텍스처 (canvas → dataURL) ---------- */
  function makeBubbleDataURL(text, accent) {
    var W = 560, H = 210;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var x = cv.getContext('2d');
    if (!x) return '';

    var bx = 20, by = 12, bw = W - 40, bh = 148, r = 50, cx = W / 2;

    // 1) 둥근 사각형 말풍선
    x.beginPath();
    x.moveTo(bx + r, by);
    x.lineTo(bx + bw - r, by);
    x.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
    x.lineTo(bx + bw, by + bh - r);
    x.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
    x.lineTo(bx + r, by + bh);
    x.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
    x.lineTo(bx, by + r);
    x.quadraticCurveTo(bx, by, bx + r, by);
    x.closePath();
    x.fillStyle = '#FFFFFF';
    x.fill();
    x.lineWidth = 9;
    x.strokeStyle = accent;
    x.lineJoin = 'round';
    x.stroke();

    // 2) 꼬리 (아래쪽 가운데)
    x.beginPath();
    x.moveTo(cx - 30, by + bh - 6);
    x.lineTo(cx, by + bh + 46);
    x.lineTo(cx + 30, by + bh - 6);
    x.closePath();
    x.fillStyle = '#FFFFFF';
    x.fill();
    x.beginPath();
    x.moveTo(cx - 30, by + bh - 4);
    x.lineTo(cx, by + bh + 46);
    x.lineTo(cx + 30, by + bh - 4);
    x.lineWidth = 9;
    x.strokeStyle = accent;
    x.stroke();
    // 꼬리와 말풍선 경계선 지우기
    x.beginPath();
    x.moveTo(cx - 25, by + bh);
    x.lineTo(cx + 25, by + bh);
    x.lineWidth = 12;
    x.strokeStyle = '#FFFFFF';
    x.stroke();

    // 3) 텍스트 (길면 자동 축소)
    var size = 82;
    var font = '900 ' + size + 'px ' + FONT_STACK;
    x.font = font;
    while (x.measureText(text).width > bw - 64 && size > 40) {
      size -= 4;
      x.font = '900 ' + size + 'px ' + FONT_STACK;
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#1F3347';
    x.fillText(text, cx, by + bh / 2 + 4);

    return cv.toDataURL('image/png');
  }

  function updateArBubbleText(c, lineIdx) {
    if (!arBubbleEl) return;
    var idx = typeof lineIdx === 'number' ? lineIdx : (state.bubbleLine % c.lines.length);
    state.bubbleLine = idx;
    var url = makeBubbleDataURL(c.lines[idx], c.accent);
    if (!url) return;
    arBubbleEl.setAttribute('material', {
      shader: 'flat', src: url, transparent: true, alphaTest: 0.02, side: 'double'
    });
    mindLastBubbleAt = performance.now();
  }

  function applyArChar(id, opts) {
    opts = opts || {};
    var c = CHARS[id];
    if (!arCharEl || !arBubbleEl) return;
    var h = AR_CHAR_H;
    var w = h * c.w / c.h;
    arCharEl.setAttribute('width', w);
    arCharEl.setAttribute('height', h);
    arCharEl.setAttribute('alt', c.name);
    arCharEl.setAttribute('src', c.sprite);
    updateArBubbleText(c, typeof opts.lineIdx === 'number' ? opts.lineIdx : 0);
    if (arAnim.found) arAnim.popAt = performance.now();
  }

  /* ---------- A-Frame 씬 연결 ---------- */
  function setupArScene() {
    if (arSceneReady || !window.AFRAME) return;
    var sc = $('arScene');
    if (!sc || !sc.hasLoaded) return;
    arScene = sc;
    arSystem = sc.systems['mindar-image-system'] || null;
    arTarget = $('targetEntity');
    arCharEl = $('arChar');
    arBubbleEl = $('arBubble');
    arAnim.t0 = performance.now();
    arSceneReady = true;

    if (arTarget) {
      arTarget.addEventListener('targetFound', onArTargetFound);
      arTarget.addEventListener('targetLost', onArTargetLost);
    }
    arScene.addEventListener('arReady', onArReady);
    arScene.addEventListener('arError', onArError);

    applyArChar(state.char, { lineIdx: 0 });
    arAnim.found = false;
  }

  function initAfterLoad() {
    if (!window.AFRAME) return;
    var sc = $('arScene');
    if (!sc) return;
    if (sc.hasLoaded) { setupArScene(); return; }
    sc.addEventListener('loaded', function () { setupArScene(); });
    // 'loaded' 이벤트를 놓친 경우를 대비한 안전 확인
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (arSceneReady) { clearInterval(timer); return; }
      if (sc.hasLoaded) { clearInterval(timer); setupArScene(); }
      if (tries > 150) clearInterval(timer);
    }, 200);
  }

  function waitArReady(cb, tries) {
    tries = tries || 0;
    if (arSceneReady) { cb(); return; }
    if (tries > 100) { showMindError('AR을 준비하지 못했어요.\n인터넷 연결을 확인한 뒤 다시 시도해 주세요.'); return; }
    setTimeout(function () { waitArReady(cb, tries + 1); }, 100);
  }

  /* ---------- MindAR 이벤트 ---------- */
  function onArReady() {
    mindRunning = true;
    hideMindLoading();
    if (state.mode !== 'mind') { stopMindSafe(); return; }
    setMindScanUI('scanning');
  }

  function onArError(evt) {
    mindRunning = false;
    mindStarted = false;
    var detail = (evt && evt.detail) || {};
    var msg = '카메라를 열 수 없어요.\n브라우저 설정에서 카메라 권한을 허용했는지 확인해 주세요.';
    if (detail.error && detail.error !== 'VIDEO_FAIL') {
      msg = 'AR을 시작하지 못했어요. (' + detail.error + ')\n잠시 후 다시 시도해 주세요.';
    }
    showMindError(msg);
  }

  function onArTargetFound() {
    arAnim.found = true;
    arAnim.popAt = performance.now();
    state.bubbleLine = 0;
    updateArBubbleText(CHARS[state.char], 0);
    setMindScanUI('found');
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  }

  function onArTargetLost() {
    arAnim.found = false;
    setMindScanUI('scanning');
  }

  /* ---------- MindAR UI ---------- */
  function setMindScanUI(mode) {
    var box = $('mindScanBox');
    var hint = $('mindHint');
    var tip = $('mindTip');
    if (!box || !hint) return;
    box.classList.toggle('found', mode === 'found');
    box.classList.toggle('scanning', mode === 'scanning');
    if (tip) tip.hidden = (mode === 'found');
    if (mode === 'found') {
      hint.textContent = '찾았다! ' + CHARS[state.char].name + ' 등장 💧';
    } else {
      hint.textContent = '핑크 뚜껑의 QR을 화면 가운데에 맞춰 주세요';
    }
  }

  function showMindLoading(text) {
    var l = $('mindLoading');
    if (l) {
      var p = l.querySelector('p');
      if (p && text) p.textContent = text;
      l.hidden = false;
    }
  }
  function hideMindLoading() {
    var l = $('mindLoading');
    if (l) l.hidden = true;
  }
  function showMindError(msg) {
    hideMindLoading();
    var box = $('mindError');
    if (!box) return;
    $('mindErrorMsg').textContent = msg || '카메라를 열 수 없어요.\n카메라 권한을 허용했는지 확인해 주세요.';
    box.hidden = false;
  }
  function hideMindError() {
    var box = $('mindError');
    if (box) box.hidden = true;
  }

  /* ---------- MindAR 시작 / 종료 ---------- */
  function resizeArScene() {
    // window resize 이벤트는 사용하지 않는다 — 종료된 MindAR 내부 리스너가 빈 video를 읽는 것을 피하고
    // A-Frame 씬 자체의 resize()만 호출해 캔버스 크기를 맞춘다.
    try {
      if (arScene && typeof arScene.resize === 'function') arScene.resize();
    } catch (e) {}
  }

  // MindAR 시스템은 start() 때마다 window resize 리스너를 추가한다.
  // 종료(stop) 후 또는 시작 전에 그 리스너가 불리면 null을 읽어 터지므로, 선제적으로 가드한다.
  function installMindResizeGuard() {
    if (!arSystem || arSystem.__icisGuarded) return;
    var orig = arSystem._resize;
    if (typeof orig !== 'function') return;
    arSystem.__icisGuarded = true;
    arSystem._resize = function () {
      if (this.__icisStopped || !this.video || !this.controller) return;
      return orig.apply(this, arguments);
    };
  }

  function enterMindMode() {
    enterFromGate();
    showView('mind');
    hideMindError();
    setMindScanUI('scanning');
    showMindLoading('카메라를 켜고 AR을 준비하고 있어요…');

    if (!window.AFRAME) {
      showMindError('AR 라이브러리를 불러오지 못했어요.\n인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
      return;
    }
    waitArReady(function () {
      if (state.mode !== 'mind') return;
      if (!arSystem) {
        showMindError('AR 시스템을 찾지 못했어요.\n페이지를 새로고침한 뒤 다시 시도해 주세요.');
        return;
      }
      // 화면이 보이기 시작한 뒤 캔버스·카메라 비율을 다시 계산
      requestAnimationFrame(function () {
        resizeArScene();
        startMind();
      });
    });
  }

  function startMind() {
    if (!arSystem || mindStarted) return;
    mindStarted = true;
    arSystem.__icisStopped = false;
    installMindResizeGuard();
    // 이전 세션에서 남은 '보이는 중' 상태를 초기화해야 다시 targetFound 이벤트가 온다
    resetArTargetVisibility();
    hideMindError();
    showMindLoading('카메라를 켜고 AR을 준비하고 있어요…');
    try {
      arSystem.start();
    } catch (e) {
      mindStarted = false;
      console.warn('[icis-ar] mindar start failed', e);
      showMindError('AR을 시작하지 못했어요.\n잠시 후 다시 시도해 주세요.');
      return;
    }
    // 5초 넘게 뚜껑이 잡혀 있으면 말풍선 문구를 바꿔 준다
    if (mindBubbleTimer) clearInterval(mindBubbleTimer);
    mindBubbleTimer = setInterval(function () {
      if (state.mode !== 'mind' || !arAnim.found) return;
      if (performance.now() - mindLastBubbleAt < 5200) return;
      var c = CHARS[state.char];
      state.bubbleLine = (state.bubbleLine + 1) % c.lines.length;
      updateArBubbleText(c, state.bubbleLine);
    }, 1000);
  }

  // 카메라 트랙·컨트롤러 정리 (중복 호출 안전)
  function resetArTargetVisibility() {
    arAnim.found = false;
    arAnim.popAt = -1;
    if (arTarget && arTarget.object3D) {
      try {
        var comp = arTarget.components && arTarget.components['mindar-image-target'];
        arTarget.object3D.visible = false;
        if (comp && comp.invisibleMatrix) {
          arTarget.object3D.matrixAutoUpdate = false;
          arTarget.object3D.matrix.copy(comp.invisibleMatrix);
        }
      } catch (e) {}
    }
    setMindScanUI('scanning');
  }

  function stopMindSafe() {
    arAnim.found = false;
    if (mindBubbleTimer) { clearInterval(mindBubbleTimer); mindBubbleTimer = null; }
    if (arSystem) {
      var sys = arSystem;
      sys.__icisStopped = true;
      if (mindRunning && sys.video) {
        try { sys.stop(); } catch (e) { console.warn('[icis-ar] mindar stop', e); }
      }
      try {
        var v = sys.video;
        if (v) {
          try { v.pause(); } catch (e2) {}
          if (v.srcObject && v.srcObject.getTracks) {
            v.srcObject.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e3) {} });
          }
          if (v.parentNode) v.parentNode.removeChild(v);
        }
        sys.video = null;
        sys.controller = null;
      } catch (e4) {}
    }
    mindStarted = false;
    mindRunning = false;
    hideMindLoading();
    resetArTargetVisibility();
  }

  function leaveMindMode() {
    stopMindSafe();
    backToGate();
  }

  /* ------------------------------------------------------------------
     8. 간단 AR 포토 모드
     ------------------------------------------------------------------ */
  function getCharImage(id) {
    if (!photoImages[id]) {
      var im = new Image();
      im.src = CHARS[id].sprite;
      photoImages[id] = im;
    }
    return photoImages[id];
  }

  function applyCharToPhoto() {
    var c = CHARS[state.char];
    var img = $('photoChar');
    if (img) { img.src = c.sprite; img.alt = c.name; }
    var bub = $('photoBubble');
    if (bub) bub.textContent = c.lines[photoState.lineIdx % c.lines.length];
    getCharImage(state.char);
    layoutPhoto();
  }

  function photoBaseHeight(rect) {
    return Math.min(rect.height * 0.46, rect.width * 1.05);
  }

  function layoutPhoto() {
    var stage = $('photoStage');
    var wrap = $('photoCharWrap');
    if (!stage || !wrap) return;
    var r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var c = CHARS[state.char];
    var h = photoBaseHeight(r) * photoState.scale;
    var w = h * (c.w / c.h);
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    wrap.style.left = (photoState.fx * r.width) + 'px';
    wrap.style.top = (photoState.fy * r.height) + 'px';
  }

  function resetPhotoLayout() {
    photoState.fx = 0.5;
    photoState.fy = 0.56;
    photoState.scale = 1;
    layoutPhoto();
    toast('위치를 가운데로 되돌렸어요!');
  }

  function enterPhotoMode() {
    enterFromGate();
    showView('photo');

    $('photoError').hidden = true;
    $('photoResult').hidden = true;
    $('photoFallbackBg').hidden = true;
    photoState.cameraOn = false;
    photoState.fx = 0.5;
    photoState.fy = 0.56;
    photoState.scale = 1;
    photoState.lineIdx = 0;
    photoPointers.clear();
    photoDrag = null;
    photoPinch = null;

    applyCharToPhoto();
    layoutPhoto();
    startPhotoCamera();
  }

  function stopPhotoStream() {
    if (photoStream) {
      try { photoStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      photoStream = null;
    }
    var v = $('photoVideo');
    if (v) {
      try { v.pause(); } catch (e2) {}
      try { v.srcObject = null; } catch (e3) {}
    }
    photoState.cameraOn = false;
  }

  function startPhotoCamera() {
    var loading = $('photoLoading');
    var errBox = $('photoError');
    errBox.hidden = true;
    loading.hidden = false;
    stopPhotoStream();
    $('photoFallbackBg').hidden = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      loading.hidden = true;
      showPhotoError('unsupported');
      return;
    }

    (async function () {
      var stream = null;
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        } catch (e1) {
          // 데스크톱 등 후면 카메라가 없는 기기에서는 기본 카메라로 한 번 더 시도
          var n = e1 && e1.name;
          if (n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError' ||
              n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'TypeError') {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw e1;
          }
        }
        if (state.mode !== 'photo') {
          stream.getTracks().forEach(function (t) { t.stop(); });
          loading.hidden = true;
          return;
        }
        photoStream = stream;
        var video = $('photoVideo');
        video.srcObject = stream;
        try { await video.play(); } catch (e2) {}
        photoState.cameraOn = true;
        loading.hidden = true;
      } catch (err) {
        loading.hidden = true;
        showPhotoError(err);
      }
    })();
  }

  function showPhotoError(err) {
    var name = (err && typeof err === 'object' && err.name) || (typeof err === 'string' ? err : 'Error');
    var title = '카메라를 열 수 없어요';
    var msg = '카메라 권한을 허용했는지 확인해 주세요.';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      msg = '카메라 권한이 거절됐어요.\n주소창의 카메라 아이콘에서 "허용"으로 바꾸고 다시 시도해 주세요.';
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      msg = '이 기기에서 카메라를 찾지 못했어요.\n카메라가 있는 기기에서 열어 주세요.';
    } else if (name === 'NotReadableError' || name === 'TrackStartError') {
      msg = '다른 앱이 카메라를 쓰고 있어요.\n다른 앱을 닫고 다시 시도해 주세요.';
    } else if (name === 'unsupported') {
      title = '이 브라우저에서는 카메라를 쓸 수 없어요';
      msg = 'HTTPS 주소에서 Safari·Chrome으로 열어 주세요.\n아래 "배경으로 계속 체험하기"로도 찍어 볼 수 있어요.';
    }
    $('photoErrorTitle').textContent = title;
    $('photoErrorMsg').textContent = msg;
    $('photoError').hidden = false;
  }

  function usePhotoFallbackBg() {
    $('photoError').hidden = true;
    $('photoFallbackBg').hidden = false;
    photoState.cameraOn = false;
    toast('배경 위에서도 캐릭터를 움직이고 찍을 수 있어요!');
  }

  function leavePhotoMode() {
    stopPhotoStream();
    $('photoResult').hidden = true;
    backToGate();
  }

  /* ---------- 물 주기 효과 ---------- */
  function waterPhoto() {
    var c = CHARS[state.char];
    photoState.lineIdx = (photoState.lineIdx + 1) % c.lines.length;
    var bub = $('photoBubble');
    if (bub) {
      bub.textContent = c.lines[photoState.lineIdx];
      bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop');
    }
    var wrap = $('photoCharWrap');
    if (wrap) {
      wrap.classList.remove('joy'); void wrap.offsetWidth; wrap.classList.add('joy');
    }
    spawnPhotoDrops(12);
    toast('💧 물방울을 줬어요!');
  }

  function spawnPhotoDrops(n) {
    var layer = $('photoDrops');
    var stage = $('photoStage');
    if (!layer || !stage) return;
    var r = stage.getBoundingClientRect();
    var cx = photoState.fx * r.width;
    var cy = photoState.fy * r.height;
    var charH = photoBaseHeight(r) * photoState.scale;

    for (var i = 0; i < n; i++) {
      var d = document.createElement('span');
      d.className = 'pdrop';
      var ang = Math.random() * Math.PI * 2;
      var rad = charH * (0.16 + Math.random() * 0.34);
      var x = cx + Math.cos(ang) * rad * 0.9;
      var y = cy + Math.sin(ang) * rad * 0.6;
      var dy = -(charH * (0.22 + Math.random() * 0.45));
      var dx = (Math.random() - 0.5) * charH * 0.28;
      d.style.left = x + 'px';
      d.style.top = y + 'px';
      d.style.setProperty('--dx', dx.toFixed(1) + 'px');
      d.style.setProperty('--dy', dy.toFixed(1) + 'px');
      d.style.setProperty('--dur', (0.8 + Math.random() * 0.7).toFixed(2) + 's');
      d.style.setProperty('--sz', (10 + Math.random() * 18).toFixed(0) + 'px');
      d.style.animationDelay = (Math.random() * 0.16).toFixed(2) + 's';
      layer.appendChild(d);
      (function (node) {
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 2000);
      })(d);
    }
  }

  /* ---------- 포토 스테이지 포인터: 드래그 · 핀치 확대 ---------- */
  function readPointerMap() {
    var arr = [];
    photoPointers.forEach(function (p, id) { arr.push({ id: id, x: p.x, y: p.y }); });
    return arr;
  }

  function onPhotoPointerDown(e) {
    if (state.mode !== 'photo') return;
    if (e.target && e.target.closest && e.target.closest('button, a')) return;
    try { $('photoStage').setPointerCapture(e.pointerId); } catch (err) {}
    photoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (photoPointers.size === 1) {
      photoDrag = { x: e.clientX, y: e.clientY, fx: photoState.fx, fy: photoState.fy };
      photoPinch = null;
    } else if (photoPointers.size === 2) {
      var pts = readPointerMap();
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      photoPinch = { dist: dist, scale: photoState.scale };
      photoDrag = null;
    }
  }

  function onPhotoPointerMove(e) {
    if (!photoPointers.has(e.pointerId)) return;
    photoPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    var stage = $('photoStage');
    var r = stage.getBoundingClientRect();
    if (photoPointers.size === 1 && photoDrag) {
      photoState.fx = clamp(photoDrag.fx + (e.clientX - photoDrag.x) / r.width, 0.06, 0.94);
      photoState.fy = clamp(photoDrag.fy + (e.clientY - photoDrag.y) / r.height, 0.08, 0.92);
      layoutPhoto();
    } else if (photoPointers.size === 2 && photoPinch) {
      var pts = readPointerMap();
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      photoState.scale = clamp(photoPinch.scale * (dist / photoPinch.dist), 0.32, 2.4);
      layoutPhoto();
    }
  }

  function onPhotoPointerEnd(e) {
    photoPointers.delete(e.pointerId);
    if (photoPointers.size < 2) photoPinch = null;
    if (photoPointers.size === 0) {
      photoDrag = null;
    } else if (photoPointers.size === 1) {
      var p = readPointerMap()[0];
      photoDrag = { x: p.x, y: p.y, fx: photoState.fx, fy: photoState.fy };
    }
  }

  function onPhotoWheel(e) {
    if (state.mode !== 'photo') return;
    e.preventDefault();
    photoState.scale = clamp(photoState.scale * Math.exp(-e.deltaY * 0.0012), 0.32, 2.4);
    layoutPhoto();
  }

  /* ---------- 캡처 합성 (canvas) ---------- */
  function rrPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawDropsOnCanvas(ctx, cw, ch, k) {
    var cx = photoState.fx * cw;
    var cy = photoState.fy * ch;
    var charH = photoBaseHeight({ height: ch / k, width: cw / k }) * photoState.scale * k;
    var spots = [
      [0.62, 0.58, 0.075], [1.42, 0.72, 0.055], [1.15, 1.06, 0.062],
      [0.55, 1.00, 0.05], [1.62, 1.15, 0.042], [0.92, 0.44, 0.048]
    ];
    for (var i = 0; i < spots.length; i++) {
      var x = cx + (spots[i][0] - 1) * charH * 0.95;
      var y = cy + (spots[i][1] - 0.9) * charH;
      var rad = spots[i][2] * charH;
      var g = ctx.createRadialGradient(x - rad * 0.32, y - rad * 0.34, rad * 0.1, x, y, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.96)');
      g.addColorStop(0.5, 'rgba(170,228,255,0.72)');
      g.addColorStop(1, 'rgba(86,188,250,0.42)');
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, rad * 0.12);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
    }
  }

  function drawBubbleOnCanvas(ctx, k, rect) {
    var bub = $('photoBubble');
    if (!bub) return;
    var br = bub.getBoundingClientRect();
    if (br.width <= 0 || br.height <= 0) return;
    var c = CHARS[state.char];
    var x = (br.left - rect.left) * k;
    var y = (br.top - rect.top) * k;
    var w = br.width * k;
    var h = br.height * k;
    var cx = x + w / 2;
    var lw = Math.max(2, 2.5 * k * 0.55);
    var r = h * 0.46;

    // 꼬리
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.24, y + h - lw * 0.8);
    ctx.lineTo(cx, y + h + h * 0.40);
    ctx.lineTo(cx + h * 0.24, y + h - lw * 0.8);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = c.accent;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 본체
    rrPath(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, r);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = c.accent;
    ctx.stroke();

    // 꼬리 이음부 정리
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.18, y + h - lw);
    ctx.lineTo(cx + h * 0.18, y + h - lw);
    ctx.lineWidth = lw * 1.4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // 텍스트
    var text = bub.textContent || '';
    var fs = Math.round(h * 0.46);
    ctx.font = '900 ' + fs + 'px ' + FONT_STACK;
    while (ctx.measureText(text).width > w - h * 0.7 && fs > 14) {
      fs -= 2;
      ctx.font = '900 ' + fs + 'px ' + FONT_STACK;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1F3347';
    ctx.fillText(text, cx, y + h / 2 + fs * 0.04);
  }

  function capturePhoto() {
    var stage = $('photoStage');
    if (!stage) return;
    var rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var video = $('photoVideo');
    var cw = 1080;
    var ch = Math.round(cw * rect.height / rect.width);
    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    if (!ctx) { toast('이 브라우저에서는 사진 저장을 지원하지 않아요.'); return; }
    var k = cw / rect.width;

    // 1) 배경 : 카메라 영상(화면과 같은 cover 크롭) 또는 하늘 배경
    if (photoState.cameraOn && video && video.videoWidth > 0) {
      var vw = video.videoWidth, vh = video.videoHeight;
      var s = Math.max(cw / vw, ch / vh);
      var dw = vw * s, dh = vh * s;
      ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    } else {
      var g = ctx.createLinearGradient(0, 0, 0, ch);
      g.addColorStop(0, '#8FD8FF');
      g.addColorStop(0.55, '#D9F3FF');
      g.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      [[0.22, 0.18, 0.20], [0.82, 0.30, 0.16], [0.70, 0.76, 0.24], [0.2, 0.62, 0.14]].forEach(function (cl) {
        ctx.beginPath();
        ctx.ellipse(cl[0] * cw, cl[1] * ch, cl[2] * cw, cl[2] * cw * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 2) 물방울 장식
    drawDropsOnCanvas(ctx, cw, ch, k);

    // 3) 캐릭터
    var c = CHARS[state.char];
    var img = getCharImage(state.char);
    var drawH = photoBaseHeight(rect) * photoState.scale * k;
    var drawW = drawH * (c.w / c.h);
    var cx = photoState.fx * rect.width * k;
    var cy = photoState.fy * rect.height * k;
    if (img.complete && img.naturalWidth) {
      ctx.save();
      ctx.shadowColor = 'rgba(8, 40, 70, 0.25)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // 4) 말풍선
    drawBubbleOnCanvas(ctx, k, rect);

    // 5) 워터마크
    var wm = '아이시스 × 크니쁘니 AR';
    var wf = Math.round(cw * 0.036);
    ctx.font = '800 ' + wf + 'px ' + FONT_STACK;
    var tw = ctx.measureText(wm).width;
    var pw = tw + wf * 1.4, ph = wf * 1.9;
    var px = (cw - pw) / 2, py = ch - ph - ch * 0.028;
    rrPath(ctx, px, py, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(15, 42, 64, 0.55)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(wm, cw / 2, py + ph / 2 + 1);

    // 6) PNG 저장
    var outName = 'icis-ar-' + c.id + '-' + timestamp() + '.png';
    canvas.toBlob(function (blob) {
      if (!blob) { toast('사진 저장에 실패했어요. 다시 시도해 주세요.'); return; }
      if (photoLastShotUrl) { try { URL.revokeObjectURL(photoLastShotUrl); } catch (e) {} }
      var url = URL.createObjectURL(blob);
      photoLastShotUrl = url;
      $('photoResultImg').src = url;
      var save = $('photoSaveLink');
      save.href = url;
      save.download = outName;
      // 자동 다운로드 (안 되는 브라우저는 결과 창의 [사진 저장] 버튼으로)
      try {
        var a = document.createElement('a');
        a.href = url; a.download = outName; a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (e2) {}
      $('photoResult').hidden = false;
    }, 'image/png');
  }

  /* ------------------------------------------------------------------
     9. 이벤트 연결 & 부팅
     ------------------------------------------------------------------ */
  function wireEvents() {
    // 게이트 : 캐릭터 선택
    $$('#charGrid .char-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pickChar(btn.getAttribute('data-char'), { announce: false });
      });
    });
    // 교체 시트 : 캐릭터 선택 → 바로 적용 후 닫기
    $$('#swapGrid .char-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pickChar(btn.getAttribute('data-char'), { announce: false });
        closeModal('swapModal');
        toast(CHARS[state.char].name + '으로 바꿨어요!');
      });
    });

    // 게이트 : 모드 진입
    $('btnMind').addEventListener('click', enterMindMode);
    $('btnPhoto').addEventListener('click', enterPhotoMode);

    // MindAR 상단 바
    $('mindBackBtn').addEventListener('click', leaveMindMode);
    $('mindInfoBtn').addEventListener('click', openLabelModal);
    $('mindSwapBtn').addEventListener('click', openSwapModal);
    $('mindMallBtn').addEventListener('click', openParentModal);

    // MindAR 오류 카드
    $('mindRetryBtn').addEventListener('click', function () {
      hideMindError();
      stopMindSafe();
      showMindLoading('카메라를 다시 켜고 있어요…');
      requestAnimationFrame(function () {
        resizeArScene();
        startMind();
      });
    });
    $('mindFallbackBtn').addEventListener('click', function () {
      stopMindSafe();
      enterPhotoMode();
    });
    $('mindErrorBackBtn').addEventListener('click', leaveMindMode);

    // 간단 AR 포토 상단 바
    $('photoBackBtn').addEventListener('click', leavePhotoMode);
    $('photoInfoBtn').addEventListener('click', openLabelModal);
    $('photoSwapBtn').addEventListener('click', openSwapModal);
    $('photoMallBtn').addEventListener('click', openParentModal);

    // 간단 AR 포토 하단 컨트롤
    $('photoWaterBtn').addEventListener('click', waterPhoto);
    $('photoShootBtn').addEventListener('click', capturePhoto);
    $('photoResetBtn').addEventListener('click', resetPhotoLayout);
    $('photoAgainBtn').addEventListener('click', function () { $('photoResult').hidden = true; });

    // 간단 AR 포토 오류 카드
    $('photoRetryBtn').addEventListener('click', startPhotoCamera);
    $('photoBgBtn').addEventListener('click', usePhotoFallbackBg);
    $('photoErrBackBtn').addEventListener('click', leavePhotoMode);

    // 포토 스테이지 : 드래그 · 핀치 확대
    var stage = $('photoStage');
    stage.addEventListener('pointerdown', onPhotoPointerDown);
    stage.addEventListener('pointermove', onPhotoPointerMove);
    stage.addEventListener('pointerup', onPhotoPointerEnd);
    stage.addEventListener('pointercancel', onPhotoPointerEnd);
    stage.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse' && photoPointers.has(e.pointerId)) onPhotoPointerEnd(e);
    });
    stage.addEventListener('wheel', onPhotoWheel, { passive: false });
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // 모달 닫기 (배경 · ✕ · ESC)
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-close]') : null;
      if (t) closeModal(t.getAttribute('data-close'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        $$('.modal').forEach(function (m) { if (!m.hidden) m.hidden = true; });
      }
    });

    // 화면 회전 · 크기 변경
    window.addEventListener('resize', function () {
      if (state.mode === 'photo') layoutPhoto();
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { if (state.mode === 'photo') layoutPhoto(); }, 250);
    });

    // 페이지를 떠날 때 카메라 정리
    window.addEventListener('pagehide', function () {
      stopPhotoStream();
      try { if (mindStarted) stopMindSafe(); } catch (e) {}
    });

    // 탭이 백그라운드로 가면 영상 일시정지 (배터리 보호)
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        var v = $('photoVideo');
        if (state.mode === 'photo' && v && photoState.cameraOn) { try { v.pause(); } catch (e) {} }
      } else if (state.mode === 'photo' && photoState.cameraOn) {
        var v2 = $('photoVideo');
        if (v2) { try { v2.play(); } catch (e2) {} }
      }
    });
  }

  function boot() {
    state.char = loadChar();
    arAnim.t0 = performance.now();
    registerAframeComponents();
    wireEvents();
    pickChar(state.char, { announce: false });
    if (document.readyState === 'complete') initAfterLoad();
    else window.addEventListener('load', initAfterLoad);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
