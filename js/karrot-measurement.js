(function () {
  'use strict';

  var storageKey = 'njob-karrot-measurement-v1';
  var storage, choice;
  var needsRefresh = false;
  var storageFailed = false;

  try {
    storage = window.localStorage;
    choice = storage.getItem(storageKey);
  } catch (_) { /* 저장소를 읽을 수 없으면 기본값은 꺼짐이다. */ }

  window.njobKarrotMeasurementAllowed = function () {
    return choice === 'allowed';
  };

  function signalOptIn() {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'njob_karrot_opt_in' });
    } catch (_) { /* 측정 큐 오류가 사이트 사용이나 선택 저장을 막지 않는다. */ }
  }

  function updateControls(selector, update) {
    document.querySelectorAll(selector).forEach(update);
  }

  function renderSettings() {
    var message = window.njobKarrotMeasurementAllowed()
      ? '당근 광고 측정이 켜져 있습니다.'
      : '당근 광고 측정이 꺼져 있습니다.';
    if (storageFailed) {
      message = '선택을 저장할 수 없습니다. 이 페이지에서 당근 광고 측정이 꺼져 있습니다. 다른 페이지로 이동하기 전에 다시 시도해 주세요.';
    }
    updateControls('[data-karrot-status]', function (status) { status.textContent = message; });
    updateControls('[data-karrot-refresh]', function (note) { note.hidden = !needsRefresh || storageFailed; });
  }

  function saveChoice(value) {
    try {
      storage.setItem(storageKey, value);
      return true;
    } catch (_) {
      if (value !== 'denied') return false;
    }
    try {
      storage.removeItem(storageKey); // 삭제해도 다음 방문은 기본값인 꺼짐으로 시작한다.
      return true;
    } catch (_) {
      return false;
    }
  }

  function setChoice(value) {
    var wasAllowed = window.njobKarrotMeasurementAllowed();
    if (value === 'allowed' && wasAllowed) return;
    if (value === 'denied') {
      choice = 'denied';
      needsRefresh = needsRefresh || wasAllowed;
    }
    storageFailed = !saveChoice(value);
    if (value === 'allowed' && !storageFailed) {
      choice = 'allowed';
      needsRefresh = false;
      signalOptIn();
    }
    renderSettings();
  }

  if (window.njobKarrotMeasurementAllowed()) signalOptIn();

  document.addEventListener('DOMContentLoaded', function () {
    var notice = document.getElementById('karrot-first-visit');
    notice.hidden = choice === 'allowed' || choice === 'denied';
    updateControls('[data-karrot-controls]', function (controls) { controls.hidden = false; });
    updateControls('[data-karrot-choice="allow"]', function (button) {
      button.addEventListener('click', function () { setChoice('allowed'); });
    });
    updateControls('[data-karrot-choice="deny"]', function (button) {
      button.addEventListener('click', function () { setChoice('denied'); });
    });
    if (notice.hidden) renderSettings();
  });

  window.addEventListener('storage', function (event) {
    if (!window.njobKarrotMeasurementAllowed() || event.storageArea !== storage) return;
    if (event.key !== null && (event.key !== storageKey || event.newValue === 'allowed')) return;
    choice = 'denied';
    needsRefresh = true;
    storageFailed = false;
    renderSettings();
  });
})();
