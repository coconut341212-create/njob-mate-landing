(function () {
  'use strict';
  var root = document.documentElement, DESIGN_W = 1280;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var staticMode = /[?&]static/.test(location.search);
  if (staticMode) root.classList.add('static');

  /* ---------- 화면 폭에 맞춰 1280 디자인을 비율대로 ---------- */
  var secs = [].slice.call(document.querySelectorAll('.sec'));
  /* 구역마다: 가로 폭에 맞추되, 세로가 화면보다 크면 화면 높이에 맞춰 더 줄인다 */
  var mq = window.matchMedia('(max-width: 767px)');
  function isMobile() { return mq.matches; }                      // 휴대폰 폭이면 모바일 배치(375px 기준)를 쓴다
  function fit() {
    var vw = root.clientWidth, vh = window.innerHeight;
    root.style.setProperty('--k', (vw / DESIGN_W).toFixed(5));
    secs.forEach(function (s) {
      var h = parseFloat(s.style.getPropertyValue('--h')) || 1000;
      var k = isMobile() ? vw / 375 : (staticMode ? vw / DESIGN_W : Math.min(vw / DESIGN_W, vh / h));
      s.style.setProperty('--k', k.toFixed(5));
    });
  }
  window.njFit = fit;
  fit();
  var lastW = window.innerWidth;                                   // 폰에서 주소창이 들어갔다 나올 때(높이만 변함)는 다시 계산하지 않는다
  window.addEventListener('resize', function () {
    if (isMobile() && window.innerWidth === lastW) return;
    lastW = window.innerWidth; fit();
  });
  if ('IntersectionObserver' in window && !staticMode) {           // 화면 밖 구역의 계속 움직이는 효과는 멈춰서 폰이 덜 버벅이게
    var vis = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('off', !e.isIntersecting); }); }, { rootMargin: '120px 0px' });
    secs.forEach(function (s) { vis.observe(s); });
  }
  var jump = location.search.match(/[?&]jump=(\w+)/);            // 확인용: ?jump=steps 처럼 특정 구역으로 바로 이동
  if (jump && document.getElementById(jump[1])) { root.style.scrollBehavior = 'auto'; document.getElementById(jump[1]).scrollIntoView(); }
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return [].slice.call((ctx || document).querySelectorAll(sel)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---------- 구역이 보이면 등장 애니메이션 시작 ---------- */
  function enter(sec) { sec.classList.add('in'); }
  if (staticMode || reduce || !('IntersectionObserver' in window)) {
    secs.forEach(enter);
  } else {
    secs.forEach(function (s) {
      var th = parseFloat(s.dataset.th) || 0.18, again = !isMobile();   // PC: 페이지를 넘길 때마다 효과가 다시 나온다 (폰은 한 번만)
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
        if (e.isIntersecting && e.intersectionRatio >= th) { enter(e.target); if (!again) io.disconnect(); }
        else if (again && e.intersectionRatio === 0) e.target.classList.remove('in');           // 화면에서 완전히 벗어나면 처음 상태로
      }); }, { threshold: [0, th], rootMargin: '0px 0px -6% 0px' });
      io.observe(s);
    });
    window.njFirst = function () { enter(secs[0]); };
  }

  /* ---------- 처음 열릴 때: 폰트·크기가 준비되면 한 번에 보여준다 (깜빡임 방지) ---------- */
  (function () {
    var shown = false;
    function reveal() {
      if (shown) return; shown = true;
      fit();
      requestAnimationFrame(function () {
        root.classList.remove('booting');
        if (window.njFirst) setTimeout(window.njFirst, 120);       // 등장 애니메이션은 화면이 나타난 뒤에 시작
      });
    }
    var FAM = ['S-CoreDream-4Regular', 'S-CoreDream-5Medium', 'S-CoreDream-6Bold', 'S-CoreDream-7ExtraBold', 'S-CoreDream-8Heavy', 'S-CoreDream-9Black'];
    if (!document.fonts || !document.fonts.load) return reveal();
    Promise.all(FAM.map(function (f) { return document.fonts.load('20px "' + f + '"', '가나다0123'); })).then(reveal, reveal);
    setTimeout(reveal, 3500);                                      // 폰트가 너무 늦으면 기다리지 않는다
  })();

  /* ---------- 장점3: 마우스가 한 칸을 눌러 선택한다 ---------- */
  (function () {
    var sec = $('#merit3'); if (!sec || reduce || staticMode) return;
    var cursor = $('[data-m3=cursor]', sec), ring = $('[data-m3=ring]', sec), tags = $$('[data-m3=tag]', sec);
    if (!cursor || !ring) return;
    sec.classList.add('m3-anim');
    var P = [640, 437.5], key = P.join(',');
    var group = $$('[data-m3=box]', sec).filter(function (el) { return el.dataset.cx + ',' + el.dataset.cy === key; });
    var marks = [ring].concat(tags), HOME = [150, 95];
    var cc = cursor.firstElementChild;
    function put(el, x, y, instant) {
      var c = el.firstElementChild; if (!c) return;
      if (instant) { var t = c.style.transition; c.style.transition = 'none'; c.style.translate = x + 'px ' + y + 'px'; void c.offsetWidth; c.style.transition = t; }
      else c.style.translate = x + 'px ' + y + 'px';
    }
    function fade(v) { marks.forEach(function (e) { e.style.opacity = v; }); }
    var visible = false, running = false;
    async function loop() {
      if (running) return; running = true;
      put(cursor, HOME[0], HOME[1], true); fade(0);
      while (true) {
        if (!visible) { await sleep(300); continue; }
        put(cursor, 0, 0);                                   // 커서가 칸으로 이동
        await sleep(1100);
        group.forEach(function (el) {                        // 클릭: 칸이 눌렸다 올라온다
          var tgt = el;
          if (isMobile()) tgt = el.firstElementChild || el;   // 폰: 겉 묶음에는 배치용 transform 이 있어서 안쪽 요소를 누른다
          else el.style.transformOrigin = P[0] + 'px ' + P[1] + 'px';
          tgt.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
        });
        if (cc) cc.animate([{ scale: '1' }, { scale: '.82' }, { scale: '1' }], { duration: 300 });
        await sleep(200); fade(1);                           // 선택! 표시
        await sleep(2000); fade(0);
        await sleep(300);
        put(cursor, HOME[0], HOME[1]);                       // 커서가 빠져나간다
        await sleep(1500);
      }
    }
    new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; if (visible) loop(); }); }, { threshold: 0.35 }).observe(sec);
  })();

  /* ---------- 장점4: 카드에 마우스를 올리면 그라데이션 ---------- */
  (function () {
    var sec = $('#merit4'); if (!sec) return;
    $$('.hov-hit', sec).forEach(function (h) {
      var fx = $('.hov-fx[data-k="' + h.dataset.k + '"]', sec); if (!fx) return;
      h.addEventListener('mouseenter', function () { fx.classList.add('on'); });
      h.addEventListener('mouseleave', function () { fx.classList.toggle('on', false); });
    });
  })();

  /* ---------- 예상 수입 계산기 ---------- */
  (function () {
    var sec = $('#calc'); if (!sec) return;
    var input = $('#salary', sec), totalEl = $('[data-live=total] .tx span', sec), tabs = $$('.ctab', sec), ghost = $('.ghost', sec);
    var totEls = [totalEl].concat($$('.mtot', sec));                      // 폰 합계 막대의 숫자도 같이 바꾼다
    var putTotal = function (t) { totEls.forEach(function (e) { if (e) e.textContent = t; }); };
    if (!input || !totalEl) return;
    function fitInput() { if (!ghost) return; ghost.textContent = input.value || '0'; input.style.width = (ghost.offsetWidth + 6) + 'px'; }
    fitInput(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitInput);
    var NJOB = 2200000, DEFAULT = { worker: 1980000, home: 0, free: 1980000 };
    var fmt = function (n) { return n.toLocaleString('ko-KR'); };
    var shown = NJOB + (parseInt(input.value.replace(/\D/g, ''), 10) || 0), raf;
    function setTotal(n, animate) {
      cancelAnimationFrame(raf);
      if (!animate || reduce) { shown = n; putTotal(fmt(n)); return; }
      var from = shown, t0 = null;
      (function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / 450); shown = Math.round(from + (n - from) * (1 - Math.pow(1 - p, 3)));
        putTotal(fmt(shown));
        if (p < 1) raf = requestAnimationFrame(step);
      })(performance.now());
    }
    function salaryOf() { return parseInt(input.value.replace(/\D/g, ''), 10) || 0; }
    input.addEventListener('focus', function () { setTimeout(function () { input.select(); }, 0); });
    input.addEventListener('input', function () {
      var digits = input.value.replace(/\D/g, '').slice(0, 7);
      input.value = digits ? fmt(parseInt(digits, 10)) : '';
      setTotal(NJOB + (parseInt(digits, 10) || 0), false); fitInput();
    });
    input.addEventListener('blur', function () { if (!input.value) input.value = '0'; fitInput(); setTotal(NJOB + salaryOf(), true); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.classList.toggle('on', t === tab); });
        var v = DEFAULT[tab.dataset.p]; input.value = fmt(v); fitInput(); setTotal(NJOB + v, true);
      });
    });
  })();

  /* ---------- 자주 묻는 질문: 눌러서 펼치기 ---------- */
  (function () {
    var sec = $('#faq'); if (!sec) return;
    var acc = $('.acc', sec), baseH = parseInt(sec.style.getPropertyValue('--h'), 10) || 1000, baseM = 600;
    if (!acc) return;
    function resize() {
      var m = isMobile(), v = m ? Math.max(baseM, Math.ceil(138 + acc.offsetHeight + 70)) : Math.max(baseH, Math.ceil(194 + acc.offsetHeight + 125));
      sec.style.setProperty(m ? '--hm' : '--h', v); if (window.njFit) window.njFit();
    }
    $$('.acc-q', acc).forEach(function (q) {
      q.addEventListener('click', function () {
        var item = q.parentNode, open = !item.classList.contains('open');
        $$('.acc-i', acc).forEach(function (i) { i.classList.toggle('open', false); $('.acc-q', i).setAttribute('aria-expanded', 'false'); });
        if (open) { item.classList.add('open'); q.setAttribute('aria-expanded', 'true'); }
      });
    });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(acc);
    resize();
  })();

  /* ---------- 신청 알림 토스트 (하단 중앙) ----------
     실제 신청 데이터와 연결되기 전까지는 "예시" 표시가 붙은 샘플 문구입니다.
     실제 데이터를 연결하면 TOAST_IS_SAMPLE 을 false 로 바꾸세요. */
  (function () {
    var TOAST_IS_SAMPLE = false;
    var el = $('#toast'); if (!el || staticMode || isMobile()) return;       // 폰에서는 알림 팝업을 띄우지 않는다(깜빡임)
    var msg = $('.msg', el), AGES = [20, 30, 40, 50, 60], NAMES = ['김', '이', '박', '최', '정', '윤', '강', '조', '한', '임', '오', '서'];
    if (!TOAST_IS_SAMPLE) el.classList.add('real');
    var last = '';
    function pick() {
      var t;
      do { t = '방금 ' + AGES[Math.floor(Math.random() * AGES.length)] + '대 ' + NAMES[Math.floor(Math.random() * NAMES.length)] + '○○ 님이 신청했어요'; } while (t === last);
      last = t; return t;
    }
    function cycle() {
      msg.textContent = pick(); el.hidden = false; void el.offsetWidth; el.classList.add('show');
      setTimeout(function () { el.classList.toggle('show', false); setTimeout(cycle, 2600 + Math.random() * 1800); }, 4200);
    }
    setTimeout(cycle, 3500);
  })();

  /* ---------- 요소 선택 모드 (이 컴퓨터에서만): 주소 끝에 ?edit 를 붙이거나 Shift+E ----------
     마우스를 올리면 요소 테두리와 이름이 보이고, 누르면 구역·이름·위치가 나옵니다. [복사]로 채팅에 붙여넣을 수 있습니다. */
  (function () {
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
    if (!local) return;
    var box = document.createElement('div'), tip = document.createElement('div'), panel = document.createElement('div');
    box.className = 'ed-box'; tip.className = 'ed-tip'; panel.className = 'ed-panel';
    [box, tip, panel].forEach(function (e) { e.hidden = true; document.body.appendChild(e); });
    var SEL = '.tx,.sh,.im,.cta,.ctab,.salary,.bub,.acc-i,.mc,.hov-fx,.mcard';
    var picked = null, text = '';
    function target(e) {
      var t = e.target; if (!t.closest || t.closest('.ed-panel')) return null;
      var el = t.closest(SEL) || t, L = el.closest('.L'); if (!L) return null;
      return { el: el, L: L, sec: el.closest('.sec') };
    }
    function info(p) {
      var L = p.L, b = (L.dataset.b || '').split(',').map(Number), name = L.dataset.n || '(이름 없음)';
      var pos = b.length === 4 && !isNaN(b[0]) ? 'PC 위치 x ' + b[0] + ', y ' + b[1] + ', 폭 ' + (b[2] - b[0]) + ', 높이 ' + (b[3] - b[1]) : '직접 만든 요소';
      var title = p.sec ? (p.sec.dataset.title || p.sec.id) : '';
      return { head: '[' + title + '] ' + name, pos: pos, mode: matchMedia('(max-width: 767px)').matches ? '모바일 배치' : 'PC 배치' };
    }
    function draw(el) { var r = el.getBoundingClientRect(); box.hidden = false; box.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; }
    function set(on) {
      root.classList.toggle('edit', on);
      if (!on) { box.hidden = tip.hidden = panel.hidden = true; picked = null; }
    }
    document.addEventListener('mouseover', function (e) {
      if (!root.classList.contains('edit')) return;
      var p = target(e); if (!p) return;
      draw(p.el); var i = info(p);
      tip.hidden = false; tip.textContent = i.head; tip.style.left = Math.min(e.clientX + 12, innerWidth - 240) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
    });
    document.addEventListener('click', function (e) {
      if (!root.classList.contains('edit')) return;
      if (e.target.closest && e.target.closest('.ed-panel')) return;
      var p = target(e); if (!p) return;
      e.preventDefault(); e.stopPropagation();
      var i = info(p); picked = p; draw(p.el);
      text = i.head + ' · ' + i.pos + ' · ' + i.mode;
      panel.hidden = false;
      panel.innerHTML = '<b></b><span></span><i></i><button type="button">복사</button><button type="button" data-x="1">끄기</button>';
      panel.children[0].textContent = i.head; panel.children[1].textContent = i.pos; panel.children[2].textContent = i.mode;
    }, true);
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x) { set(false); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1200); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.shiftKey && (e.key === 'E' || e.key === 'e') && !/INPUT|TEXTAREA/.test((e.target || {}).tagName)) set(!root.classList.contains('edit'));
      if (e.key === 'Escape' && root.classList.contains('edit') && !document.getElementById('apply').classList.contains('open')) set(false);
    });
    window.addEventListener('scroll', function () { if (picked && root.classList.contains('edit')) draw(picked.el); }, { passive: true });
    if (/[?&]edit/.test(location.search)) set(true);
  })();
})();
