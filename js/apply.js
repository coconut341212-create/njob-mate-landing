/* 신청 화면: CTA 를 누르면 열리는 5단계 폼 + 접수 완료 화면
 *
 * 확인 필요(TODO-확인필요.md 참고)
 *  - 신청 정보를 보낼 곳: window.NJOB_APPLY_ENDPOINT 가 비어 있으면 어디로도 전송하지 않고 접수 성공만 흉내 냅니다.
 *  - 입금 박스 금액(AMOUNT)과 근거 문구, 90만원 혜택 조건, 동의서 전문(법무 검토)
 */
(function () {
  'use strict';
  var AMOUNT = 2200000;                         // 확인 필요: 입금 박스에 보여줄 금액
  var TITLE = 'N잡메이트 신청하기';
  var JOBS = [['직장인', '🏢'], ['주부·육아', '🏠'], ['자영업', '💼'], ['프리랜서', '💻'], ['기타', '🌿']];
  var AGES = [['20대', '🎉'], ['30대', '👟'], ['40대', '🔥'], ['50대', '🕶️'], ['60대 이상', '🏆']];
  var TIMES = [['오전', '🌤️', '09~12시'], ['오후', '☀️', '12~18시']];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var root = document.getElementById('apply');
  if (!root) return;
  var S, lastFocus, stage, bar, count, backBtn, raf;

  var fmt = function (n) { return n.toLocaleString('ko-KR'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4 10-10"/></svg>'
  };

  /* ---------- 뼈대 ---------- */
  root.innerHTML =
    '<div class="ap-top"><button type="button" class="ap-icon" data-a="back" aria-label="이전">' + ICON.back + '</button>' +
    '<span class="ttl">' + TITLE + '</span><button type="button" class="ap-icon" data-a="close" aria-label="닫기">' + ICON.close + '</button></div>' +
    '<div class="ap-body"><div class="ap-wrap"><div class="ap-bar" role="progressbar" aria-valuemin="0" aria-valuemax="5"><i></i></div><div class="ap-count"></div><div id="ap-stage"></div></div></div>';
  stage = root.querySelector('#ap-stage'); bar = root.querySelector('.ap-bar i'); count = root.querySelector('.ap-count'); backBtn = root.querySelector('[data-a=back]');

  /* ---------- 단계별 화면 ---------- */
  function optList(items, key) {
    return '<div class="ap-list">' + items.map(function (it) {
      return '<button type="button" class="ap-opt' + (S[key] === it[0] ? ' on' : '') + '" data-a="pick" data-k="' + key + '" data-v="' + esc(it[0]) + '">' +
        '<span class="ic" aria-hidden="true">' + it[1] + '</span><span class="tx">' + esc(it[0]) + (it[2] ? '<small>' + it[2] + '</small>' : '') + '</span><span class="rd" aria-hidden="true"></span></button>';
    }).join('') + '</div>';
  }
  function consent(key, title, req, doc, ask) {
    var v = S[key];
    return '<div class="ap-cs" data-cs="' + key + '"><h3><span>' + title + ' ' + (req ? '<b>(필수)</b>' : '<span class="opt">(선택)</span>') + '</span>' +
      '<button type="button" class="ap-tg" data-a="toggle" aria-label="내용 보기">+</button></h3><div class="doc">' + doc + '</div>' +
      '<div class="ap-ask"><span>' + ask + '</span><span class="ap-yn"><button type="button" data-a="yn" data-k="' + key + '" data-v="1" class="' + (v === true ? 'on' : '') + '">동의</button>' +
      '<button type="button" data-a="yn" data-k="' + key + '" data-v="0" class="no' + (v === false ? ' on' : '') + '">동의 안 함</button></span></div></div>';
  }
  function payBox(id) {
    return '<div class="ap-pay"><span class="lg" aria-hidden="true">N</span><div><div class="lb">입금</div><div class="am" id="' + id + '">' + fmt(AMOUNT) + '원</div></div></div>';
  }
  var screens = {
    1: function () {
      var sidoOpts = '<option value="">시/도 선택</option>' + Object.keys(window.NJOB_REGIONS).map(function (k) { return '<option' + (S.sido === k ? ' selected' : '') + '>' + k + '</option>'; }).join('');
      return '<h2 class="ap-q" tabindex="-1">어느 지역에 거주하시나요?</h2>' +
        '<label class="ap-sel"><select id="ap-sido" aria-label="시/도">' + sidoOpts + '</select></label>' +
        '<label class="ap-sel"><select id="ap-sigungu" aria-label="시/군/구"' + (S.sido ? '' : ' disabled') + '>' + sigunguOpts() + '</select></label>' +
        '<button type="button" class="ap-btn" id="ap-next" data-a="next"' + (S.sido && S.sigungu ? '' : ' disabled') + '><span>다음</span>' + ICON.arrow + '</button>';
    },
    2: function () { return '<h2 class="ap-q" tabindex="-1">직업이 어떻게 되시나요?</h2>' + optList(JOBS, 'job'); },
    3: function () { return '<h2 class="ap-q" tabindex="-1">연령대가 어떻게 되시나요?</h2>' + optList(AGES, 'age'); },
    4: function () { return '<h2 class="ap-q" tabindex="-1">상담 가능 시간을 선택해주세요</h2>' + optList(TIMES, 'time'); },
    5: function () {
      return '<h2 class="ap-q" tabindex="-1">지금 신청하면<br><em>90만원 혜택</em>을 받아볼 수 있어요</h2>' + payBox('ap-amt') +
        '<p class="ap-note">* 혜택은 조건 충족 시 지급됩니다.<br>* 첫 달 평균 금액 기준<br>* 수당은 보험계약 체결 후 발생하며 개인차가 있고, 수입을 보장하지 않습니다.</p>' +
        '<div class="ap-field"><label for="ap-name">이름</label><input id="ap-name" type="text" autocomplete="name" placeholder="홍길동" maxlength="20" value="' + esc(S.name) + '"><div class="err" id="ap-name-err"></div></div>' +
        '<div class="ap-field"><label for="ap-phone">휴대폰 번호</label><input id="ap-phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13" value="' + esc(S.phone) + '"><div class="err" id="ap-phone-err"></div></div>' +
        '<div class="ap-consent">' +
        consent('privacy', '개인정보 수집·이용 동의', true,
          '<p><b>수집 항목</b> 성명, 휴대전화번호, 거주 지역, 직업, 연령대, 상담 가능 시간</p><p><b>이용 목적</b> 보험설계사 위촉 지원 상담 및 절차 안내</p><p><b>보유 기간</b> 최종 상담일로부터 6개월</p><p>동의를 거부하실 수 있으며, 거부 시 상담 신청이 제한됩니다.</p>',
          '위 개인정보를 수집·이용하는 것에 동의합니다.') +
        consent('marketing', '위촉 설명회·교육 일정 안내 수신 동의', false,
          '<p>위촉 설명회, 교육 일정 등의 안내를 문자로 받습니다.</p><p>동의하지 않으셔도 상담 신청은 정상적으로 가능합니다.</p>',
          '안내 문자 수신에 동의합니다.') + '</div>' +
        '<button type="button" class="ap-btn" id="ap-submit" data-a="submit" aria-disabled="true"><span>신청 완료하기</span></button><p class="ap-need" id="ap-need" role="status"></p>';
    },
    6: function () {
      return '<div class="ap-done"><span class="ck">' + ICON.check + '</span><h2 class="ap-q" tabindex="-1">신청이 접수됐어요</h2>' +
        '<p class="sub">담당자가 확인한 뒤 선택하신 시간대(' + esc(S.time) + ')에 연락드려요.</p>' + payBox('ap-amt') +
        '<p class="ap-note">* 혜택은 조건 충족 시 지급됩니다.<br>* 첫 달 평균 금액 기준<br>* 수당은 보험계약 체결 후 발생하며 개인차가 있고, 수입을 보장하지 않습니다.</p>' +
        '<button type="button" class="ap-btn" data-a="close"><span>닫기</span></button></div>';
    }
  };
  function sigunguOpts() {
    var list = S.sido ? window.NJOB_REGIONS[S.sido] : [];
    return '<option value="">시/군/구 선택</option>' + list.map(function (k) { return '<option' + (S.sigungu === k ? ' selected' : '') + '>' + k + '</option>'; }).join('');
  }

  /* ---------- 화면 바꾸기 ---------- */
  function go(n, dir) {
    S.step = n;
    stage.innerHTML = '<div class="ap-step' + (dir === 'back' ? ' back' : '') + '">' + screens[n]() + '</div>';
    var pct = Math.min(100, n * 20);
    bar.style.width = pct + '%'; bar.parentNode.setAttribute('aria-valuenow', Math.min(n, 5));
    count.textContent = n <= 5 ? n + '/5' : '';
    backBtn.style.visibility = n === 6 ? 'hidden' : 'visible';
    var q = stage.querySelector('.ap-q'); if (q) q.focus({ preventScroll: true });
    root.querySelector('.ap-body').scrollTop = 0;
    if (n === 5) validate();
    if (n === 6) countUp(document.getElementById('ap-amt'), AMOUNT);
  }

  /* ---------- 숫자 올라가는 애니메이션 ---------- */
  function countUp(el, target) {
    if (!el) return;
    if (reduce) { el.textContent = fmt(target) + '원'; return; }
    var t0 = null; el.textContent = '0원';
    cancelAnimationFrame(raf);
    setTimeout(function () {
      (function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / 1400), v = Math.round(target * (1 - Math.pow(1 - p, 3)));
        el.textContent = fmt(v) + '원';
        if (p < 1) raf = requestAnimationFrame(step);
      })(performance.now());
    }, 500);
  }

  /* ---------- 5단계 입력 검사 ---------- */
  var NAME_RE = /^[가-힣a-zA-Z·\s]{2,20}$/, PHONE_RE = /^01[016789]-\d{3,4}-\d{4}$/;
  function fmtPhone(v) {
    var d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 7) return d.slice(0, 3) + '-' + d.slice(3);
    return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }
  /* 아직 채우지 않은 항목 이름과 위치를 돌려준다 */
  function missing() {
    var m = [];
    if (!NAME_RE.test(S.name.trim())) m.push(['이름', '#ap-name']);
    if (!PHONE_RE.test(S.phone)) m.push(['휴대폰 번호', '#ap-phone']);
    if (S.privacy !== true) m.push(['개인정보 수집·이용 동의(필수)', '[data-cs=privacy]']);
    return m;
  }
  function validate() {
    var btn = document.getElementById('ap-submit'); if (!btn) return false;
    var m = missing(), ok = m.length === 0;
    btn.classList.toggle('off', !ok); btn.setAttribute('aria-disabled', ok ? 'false' : 'true');
    var need = document.getElementById('ap-need');
    if (need) need.textContent = ok ? '' : m.map(function (x) { return x[0]; }).join(', ') + '을(를) 확인해 주세요.';
    return ok;
  }

  /* ---------- 접수 ---------- */
  function payload() {
    return { region: S.sido + ' ' + S.sigungu, job: S.job, age: S.age, time: S.time, name: S.name.trim(), phone: S.phone,
      consent: { privacy: S.privacy === true, marketing: S.marketing === true }, at: new Date().toISOString() };
  }
  /* 확인 필요: 전송처가 정해지면 window.NJOB_APPLY_ENDPOINT 에 주소를 넣으세요. 비어 있으면 아무 곳으로도 보내지 않습니다. */
  function submitApplication(data) {
    var url = window.NJOB_APPLY_ENDPOINT;
    if (!url) return new Promise(function (r) { setTimeout(r, 700); });
    /* 구글 Apps Script 웹 앱은 브라우저 사전 확인(CORS)에 답하지 않으므로 text/plain + no-cors 로 보낸다.
       응답 내용은 읽을 수 없고, 네트워크 오류가 없으면 접수된 것으로 본다. */
    return fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) });
  }
  function submit() {
    if (!validate()) {                                  // 비어 있는 곳으로 이동해서 알려준다
      var first = missing()[0], t = document.querySelector(first[1]);
      if (t) { t.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); t.classList.remove('ap-shake'); void t.offsetWidth; t.classList.add('ap-shake'); if (t.focus && t.tagName === 'INPUT') t.focus({ preventScroll: true }); }
      return;
    }
    var btn = document.getElementById('ap-submit'); btn.disabled = true; btn.firstElementChild.textContent = '접수 중…';
    submitApplication(payload()).then(function () { go(6); }).catch(function () {
      btn.disabled = false; btn.firstElementChild.textContent = '신청 완료하기'; validate();
      var err = document.getElementById('ap-phone-err'); if (err) err.textContent = '일시적인 오류가 있어요. 잠시 후 다시 시도해 주세요.';
    });
  }

  /* ---------- 열기/닫기 ---------- */
  function open() {
    S = { step: 1, sido: '', sigungu: '', job: '', age: '', time: '', name: '', phone: '', privacy: null, marketing: null };
    lastFocus = document.activeElement; root.hidden = false; root.classList.add('open'); document.documentElement.classList.add('apply-open');
    go(1);
  }
  function close() {
    root.classList.remove('open'); root.hidden = true; document.documentElement.classList.remove('apply-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var cta = e.target.closest && e.target.closest('a.cta, .js-apply');
    if (cta) { e.preventDefault(); open(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('open')) close(); });

  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a;
    if (a === 'close') close();
    else if (a === 'back') { if (S.step > 1 && S.step < 6) go(S.step - 1, 'back'); else close(); }
    else if (a === 'next') { if (S.sido && S.sigungu) go(2); }
    else if (a === 'pick') {
      S[el.dataset.k] = el.dataset.v;
      [].forEach.call(stage.querySelectorAll('.ap-opt'), function (b) { b.classList.toggle('on', b === el); });
      setTimeout(function () { go(S.step + 1); }, reduce ? 0 : 300);
    }
    else if (a === 'toggle') el.closest('.ap-cs').classList.toggle('open');
    else if (a === 'yn') {
      S[el.dataset.k] = el.dataset.v === '1';
      [].forEach.call(el.parentNode.children, function (b) { b.classList.toggle('on', b === el); });
      validate();
    }
    else if (a === 'submit') submit();
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'ap-sido') {
      S.sido = e.target.value; S.sigungu = '';
      var sg = document.getElementById('ap-sigungu'); sg.innerHTML = sigunguOpts(); sg.disabled = !S.sido;
      document.getElementById('ap-next').disabled = true;
    } else if (e.target.id === 'ap-sigungu') {
      S.sigungu = e.target.value; document.getElementById('ap-next').disabled = !(S.sido && S.sigungu);
    }
  });
  root.addEventListener('input', function (e) {
    if (e.target.id === 'ap-name') { S.name = e.target.value; document.getElementById('ap-name-err').textContent = ''; validate(); }
    else if (e.target.id === 'ap-phone') { e.target.value = S.phone = fmtPhone(e.target.value); document.getElementById('ap-phone-err').textContent = ''; validate(); }
  });
  root.addEventListener('focusout', function (e) {
    if (e.target.id === 'ap-name' && S.name && !NAME_RE.test(S.name.trim())) document.getElementById('ap-name-err').textContent = '이름을 확인해 주세요.';
    if (e.target.id === 'ap-phone' && S.phone && !PHONE_RE.test(S.phone)) document.getElementById('ap-phone-err').textContent = '휴대폰 번호를 확인해 주세요.';
  });
  window.njOpenApply = open;
  var dbg = location.search.match(/[?&]apply=(\d)/);              // 확인용: ?apply=5 처럼 특정 단계를 바로 연다
  if (dbg) {
    open(); S.sido = '서울'; S.sigungu = '강남구'; S.job = '직장인'; S.age = '30대'; S.time = '오전';
    if (+dbg[1] > 1) go(+dbg[1]);
  }
})();
