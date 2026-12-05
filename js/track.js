/* N잡메이트 측정 스크립트 — dataLayer 에만 사실을 쌓는다. 태그(GA4·구글애즈·메타·틱톡·당근)는 GTM 이 붙인다.
 *
 * 원칙
 *  - 이름·전화번호 등 입력값은 읽지도 보내지도 않는다. 보내는 값은 버튼 위치·단계·선택지(직업·연령대·시간대·시/도)·
 *    동의 여부·오류가 난 칸 이름 같은 분류값뿐이다.
 *  - apply.js 는 건드리지 않고 #apply 화면 변화만 관찰한다(ERP 연동 패치와 충돌 없음).
 *  - 모든 이벤트에 landing_version 과 ab_assign(진행 중인 A/B 배정)이 자동으로 붙는다.
 *  - GTM 이 이전 값을 유지하므로 push() 는 값을 주지 않은 매개변수를 undefined 로 비워 보낸다.
 *
 * 이벤트 목록 (이름 → 붙는 값)
 *  landing_view         접속 시 1회                     (공통값만)
 *  scroll_depth         25/50/75/100%                  percent
 *  section_view         구역이 화면에 충분히 보임          section, section_order
 *  engaged_time         탭을 보고 있던 시간 10/30/60/120초  engaged_seconds
 *  faq_open             FAQ 펼침                        faq_item
 *  calc_tab             계산기 탭 전환                   calc_tab
 *  cta_click            신청 버튼 클릭                   placement, section
 *  apply_open           신청 창 열림                     entry, lead_event_id
 *  apply_step           단계 화면 도착(1~5)               step, step_name
 *  apply_select         선택지 고름                      step, option_field, option_value
 *  apply_back           뒤로 감                         step
 *  apply_close          창 닫음                         step, completed, via
 *  apply_error          입력 오류 표시                   error_field
 *  consent_choice       동의 / 동의 안 함                consent_item, consent_value
 *  apply_submit_blocked 필수 항목이 비어 제출이 막힘        missing
 *  apply_submit         제출 시도(입력 유효)              lead_event_id
 *  generate_lead        접수 완료 화면 도착   ← 전환       lead_event_id, form_id
 *  apply_abandon        신청 중 탭을 떠남                 step
 *  experiment_view      A/B 배정 노출                    exp_id, exp_variant
 *
 * A/B 테스트 쓰는 법 (현재 진행 중인 실험 없음)
 *  0) 배정 코드는 track.js 바로 다음 스크립트에서 실행한다(landing_view 에도 배정값이 실리도록).
 *  1) 어디서든  var v = window.njExperiment('hero_copy', ['A', 'B']);  → 'A' 또는 'B' (브라우저마다 고정)
 *  2) <html> 에 class 'exp-hero_copy-B' 가 붙으므로 CSS 만으로도 변형을 만들 수 있다.
 *  3) 확인용 강제: 주소 뒤에 ?ab_hero_copy=B
 *  4) 이후 모든 이벤트의 ab_assign 에 'hero_copy=B' 가 들어간다. 접수 때 ERP 로 넘길 값은 window.njAttribution() 이다.
 */
(function () {
  'use strict';
  var LANDING_VERSION = 'v1';       // 화면 구성을 크게 바꿀 때 올린다(v2…). 모든 이벤트에 붙는다.
  var SEND_CLICK_IDS = false;       // true 로 바꾸면 njAttribution() 에 광고 클릭 ID(gclid 등)가 포함된다 — 처리방침·동의 문구 반영 뒤에만.
  var STEP_NAMES = { 1: 'region', 2: 'job', 3: 'age', 4: 'time', 5: 'info', 6: 'done' };
  var GTM_RESET_PARAMS = [
    'placement', 'section', 'section_order', 'step', 'step_name', 'option_field',
    'option_value', 'percent', 'engaged_seconds', 'faq_item', 'calc_tab', 'entry',
    'error_field', 'consent_item', 'consent_value', 'missing', 'completed', 'via',
    'exp_id', 'exp_variant', 'lead_event_id', 'form_id'
  ];

  var dl = window.dataLayer = window.dataLayer || [];
  var assigned = {};                // 실험 배정: { hero_copy: 'B' }
  var leadEventId = '', lastCta = '';

  /* ---------- 공통 ---------- */
  function abAssign() {
    return Object.keys(assigned).sort().map(function (k) { return k + '=' + assigned[k]; }).join(',');
  }
  function push(name, params) {
    var o = { event: name, landing_version: LANDING_VERSION };
    GTM_RESET_PARAMS.forEach(function (k) { o[k] = undefined; });
    var ab = abAssign(); if (ab) o.ab_assign = ab;
    if (params) Object.keys(params).forEach(function (k) { if (params[k] !== undefined && params[k] !== null && params[k] !== '') o[k] = params[k]; });
    dl.push(o);
  }
  window.njTrack = push;
  function newId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* 아래 대체 */ }
    return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function sget(kind, k) { try { return window[kind].getItem(k); } catch (e) { return null; } }
  function sset(kind, k, v) { try { window[kind].setItem(k, v); } catch (e) { /* 저장소가 막혀도 동작은 계속 */ } }
  function sectionOf(el) { var s = el && el.closest && el.closest('section.sec'); return s ? s.id : ''; }
  function curStep() {
    var bar = document.querySelector('#apply .ap-bar');
    return bar ? (Number(bar.getAttribute('aria-valuenow')) || undefined) : undefined;
  }
  function isDone() { return !!document.querySelector('#apply .ap-done'); }
  function qget(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }   // 구형 브라우저에서 예외가 나도 측정 전체가 멈추지 않게

  /* ---------- A/B 배정 ---------- */
  window.njExperiment = function (id, variants) {
    if (!id || !variants || variants.length < 2) return variants && variants[0];
    if (assigned[id]) return assigned[id];
    var forced = qget('ab_' + id);
    var v = forced && variants.indexOf(forced) >= 0 ? forced : sget('localStorage', 'njob-exp-' + id);
    if (variants.indexOf(v) < 0) v = variants[Math.floor(Math.random() * variants.length)];
    if (!(forced && variants.indexOf(forced) >= 0)) sset('localStorage', 'njob-exp-' + id, v);   // 확인용 강제값은 저장하지 않는다
    assigned[id] = v;
    document.documentElement.classList.add('exp-' + id + '-' + v);
    if (!sget('sessionStorage', 'njob-expv-' + id)) { sset('sessionStorage', 'njob-expv-' + id, '1'); push('experiment_view', { exp_id: id, exp_variant: v }); }
    return v;
  };

  /* ---------- ERP 로 넘길 값(접수 데이터와 광고·실험을 이어 주는 열쇠) ---------- */
  var CLICK_IDS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid'];
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  (function captureIncoming() {
    var found = {};
    CLICK_IDS.concat(UTM_KEYS).forEach(function (k) { var v = qget(k); if (v) found[k] = String(v).trim().slice(0, 100); });
    if (Object.keys(found).length && !sget('sessionStorage', 'njob-attr')) sset('sessionStorage', 'njob-attr', JSON.stringify(found));   // 첫 유입 기준
  })();
  window.njAttribution = function () {
    var a = {}, saved = {};
    try { saved = JSON.parse(sget('sessionStorage', 'njob-attr')) || {}; } catch (e) { saved = {}; }
    UTM_KEYS.forEach(function (k) { if (saved[k]) a[k] = saved[k]; });
    if (SEND_CLICK_IDS) CLICK_IDS.forEach(function (k) { if (saved[k]) a[k] = saved[k]; });
    a.landing_version = LANDING_VERSION;
    var ab = abAssign(); if (ab) a.ab_assign = ab;
    if (leadEventId) a.lead_event_id = leadEventId;
    return a;
  };

  /* ---------- 접속 ----------
     실험 배정(njExperiment)이 같은 로딩 안에서 끝난 뒤 값이 실리도록 한 박자 늦춰 보낸다. */
  function sendLandingView() { setTimeout(function () { push('landing_view'); }, 0); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sendLandingView); else sendLandingView();

  /* ---------- 스크롤 깊이 ---------- */
  (function () {
    var marks = [25, 50, 75, 100], hit = {}, ticking = false;
    function check() {
      ticking = false;
      var doc = document.documentElement, total = Math.max(doc.scrollHeight, document.body.scrollHeight) - window.innerHeight;
      if (total <= 0) return;
      var pct = (window.pageYOffset || doc.scrollTop) / total * 100;
      marks.forEach(function (m) { if (!hit[m] && pct >= (m === 100 ? 98 : m)) { hit[m] = 1; push('scroll_depth', { percent: m }); } });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  })();

  /* ---------- 구역 노출 ---------- */
  (function () {
    if (!('IntersectionObserver' in window)) return;
    var secs = [].slice.call(document.querySelectorAll('section.sec')), seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var id = e.target.id; if (!id || seen[id]) return;
        var need = Math.min(e.boundingClientRect.height * 0.5, window.innerHeight * 0.4);   // 큰 구역은 화면의 40% 만 차지해도 본 것으로 본다
        if (e.intersectionRect.height >= need) { seen[id] = 1; io.unobserve(e.target); push('section_view', { section: id, section_order: secs.indexOf(e.target) + 1 }); }
      });
    }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1] });
    secs.forEach(function (s) { io.observe(s); });
  })();

  /* ---------- 머문 시간(탭이 보이는 동안만) ---------- */
  (function () {
    var marks = [10, 30, 60, 120], visible = 0, last = Date.now(), i = 0, timer;
    function tick() {
      var now = Date.now();
      if (document.visibilityState === 'visible') visible += (now - last) / 1000;
      last = now;
      while (i < marks.length && visible >= marks[i]) { push('engaged_time', { engaged_seconds: marks[i] }); i++; }
      if (i >= marks.length) clearInterval(timer);
    }
    timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', function () { last = Date.now(); });
  })();

  /* ---------- 클릭: CTA · FAQ · 계산기 · 신청 창 안의 버튼 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var cta = t.closest('a.cta, .js-apply');
    if (cta) {
      var all = [].slice.call(document.querySelectorAll('a.cta, .js-apply'));
      lastCta = 'cta_' + (all.indexOf(cta) + 1);
      push('cta_click', { placement: lastCta, section: sectionOf(cta) });
      return;
    }
    var q = t.closest('.acc-q');
    if (q) {
      var items = [].slice.call(document.querySelectorAll('#faq .acc-q'));
      if (!q.parentNode.classList.contains('open')) push('faq_open', { faq_item: items.indexOf(q) + 1 });   // 펼치는 클릭만(닫는 클릭 제외)
      return;
    }
    var tab = t.closest('.ctab');
    if (tab && tab.dataset.p) { push('calc_tab', { calc_tab: tab.dataset.p }); return; }

    var root = document.getElementById('apply');
    if (!root || !root.contains(t)) return;
    var b = t.closest('[data-a]'); if (!b) return;
    var a = b.dataset.a;
    if (a === 'pick') push('apply_select', { step: curStep(), option_field: b.dataset.k, option_value: b.dataset.v });
    else if (a === 'back') { if (curStep() === 1) push('apply_close', { step: 1, completed: false, via: 'back' }); else if (!isDone()) push('apply_back', { step: curStep() }); }   // 1단계에서 뒤로 = 창 닫힘
    else if (a === 'close') push('apply_close', { step: curStep(), completed: isDone() });
    else if (a === 'yn') push('consent_choice', { consent_item: b.dataset.k, consent_value: b.dataset.v === '1' ? 'agree' : 'decline' });
    else if (a === 'submit') {
      if (b.getAttribute('aria-disabled') === 'true') {
        var need = (document.getElementById('ap-need') || {}).textContent || '', miss = [];
        if (/이름/.test(need)) miss.push('name');
        if (/휴대폰/.test(need)) miss.push('phone');
        if (/동의/.test(need)) miss.push('consent');
        push('apply_submit_blocked', { missing: miss.join(',') });
      } else push('apply_submit', { lead_event_id: leadEventId });
    }
  }, true);
  document.addEventListener('keydown', function (e) {
    var root = document.getElementById('apply');
    if (e.key === 'Escape' && root && root.classList.contains('open')) push('apply_close', { step: curStep(), completed: isDone(), via: 'esc' });
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'ap-sido' && e.target.value) push('apply_select', { step: 1, option_field: 'sido', option_value: e.target.value });   // 시/도까지만(시/군/구·입력칸은 보내지 않음)
  }, true);

  /* ---------- 신청 창 관찰: 열림 / 단계 / 오류 / 접수 완료 / 이탈 ---------- */
  function watch() {
    var root = document.getElementById('apply');
    if (!root) return false;
    var wasOpen = root.classList.contains('open'), lastStep = '', done = false, abandoned = false, lastErr = {};
    new MutationObserver(function () {
      var open = root.classList.contains('open');
      if (open && !wasOpen) {
        lastStep = ''; done = false; abandoned = false; lastErr = {};
        leadEventId = newId();
        push('apply_open', { entry: lastCta || 'direct', lead_event_id: leadEventId }); lastCta = '';
      }
      wasOpen = open;
      if (isDone()) {   // 접수 중에 창을 닫아도 완료 화면은 닫힌 창 안에 그려지므로 open 검사보다 먼저 본다
        if (!done) { done = true; push('generate_lead', { lead_event_id: leadEventId, form_id: 'apply' }); }
        return;
      }
      if (!open) return;
      done = false;
      var step = String(curStep() || '');
      if (step && step !== lastStep) { lastStep = step; push('apply_step', { step: Number(step), step_name: STEP_NAMES[step] }); }
      /* 오류 문구가 새로 생겼을 때만(값은 읽지 않고 칸 이름만) */
      [['ap-name-err', 'name'], ['ap-phone-err', 'phone']].forEach(function (p) {
        var el = document.getElementById(p[0]), txt = el ? el.textContent.trim() : '';
        if (txt && lastErr[p[0]] !== txt) { lastErr[p[0]] = txt; push('apply_error', { error_field: p[1] === 'phone' && /일시적/.test(txt) ? 'submit' : p[1] }); }
        if (!txt) lastErr[p[0]] = '';
      });
      var need = document.getElementById('ap-need'), nt = need ? need.textContent.trim() : '';   // 전송 실패 안내는 이 칸에 뜬다(ERP 연동판)
      if (/일시적/.test(nt)) { if (lastErr['ap-need'] !== nt) { lastErr['ap-need'] = nt; push('apply_error', { error_field: 'submit' }); } } else lastErr['ap-need'] = '';
    }).observe(root, { attributes: true, childList: true, subtree: true, characterData: true, attributeFilter: ['class', 'aria-valuenow'] });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && root.classList.contains('open') && !isDone() && !abandoned) { abandoned = true; push('apply_abandon', { step: curStep() }); }
    });
    return true;
  }
  if (!watch()) document.addEventListener('DOMContentLoaded', watch);
})();
