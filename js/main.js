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
  fit(); window.addEventListener('resize', fit);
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
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { enter(e.target); io.disconnect(); } }); },
        { threshold: parseFloat(s.dataset.th) || 0.18, rootMargin: '0px 0px -6% 0px' });
      io.observe(s);
    });
    enter(secs[0]);
  }

  /* ---------- 장점3: 마우스가 한 칸을 눌러 선택한다 ---------- */
  (function () {
    var sec = $('#merit3'); if (!sec || reduce || staticMode || isMobile()) return;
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
          el.style.transformOrigin = P[0] + 'px ' + P[1] + 'px';
          el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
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
    if (!input || !totalEl) return;
    function fitInput() { if (!ghost) return; ghost.textContent = input.value || '0'; input.style.width = (ghost.offsetWidth + 6) + 'px'; }
    fitInput(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitInput);
    var NJOB = 2200000, DEFAULT = { worker: 1980000, home: 0, free: 1980000 };
    var fmt = function (n) { return n.toLocaleString('ko-KR'); };
    var shown = NJOB + (parseInt(input.value.replace(/\D/g, ''), 10) || 0), raf;
    function setTotal(n, animate) {
      cancelAnimationFrame(raf);
      if (!animate || reduce) { shown = n; totalEl.textContent = fmt(n); return; }
      var from = shown, t0 = null;
      (function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / 450); shown = Math.round(from + (n - from) * (1 - Math.pow(1 - p, 3)));
        totalEl.textContent = fmt(shown);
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
      var m = isMobile(), v = m ? Math.max(baseM, Math.ceil(118 + acc.offsetHeight + 70)) : Math.max(baseH, Math.ceil(194 + acc.offsetHeight + 125));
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
    var el = $('#toast'); if (!el || staticMode) return;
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
})();
