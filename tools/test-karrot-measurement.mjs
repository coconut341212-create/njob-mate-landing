import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const scriptPath = new URL('../js/karrot-measurement.js', import.meta.url);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const key = 'njob-karrot-measurement-v1';
const optIn = { event: 'njob_karrot_opt_in' };

function fixture({
  stored = null, readFails = false, writeFails = false, removeFails = false,
  pushFails = false, hasDataLayer = true,
} = {}) {
  const events = [];
  const pageListeners = {};
  const windowListeners = {};
  let reloads = 0;
  const control = () => ({
    hidden: true,
    textContent: '',
    addEventListener(type, callback) { this[type] = callback; },
  });
  const notice = control();
  const allow = control();
  const deny = control();
  const status = control();
  const refresh = control();
  const nodes = {
    '[data-karrot-choice="allow"]': [allow],
    '[data-karrot-choice="deny"]': [deny],
    '[data-karrot-status]': [status],
    '[data-karrot-refresh]': [refresh],
  };
  const storage = {
    getItem(name) {
      assert.equal(name, key);
      if (readFails) throw new Error('Cannot read storage');
      return stored;
    },
    setItem(name, value) {
      assert.equal(name, key);
      if (writeFails) throw new Error('Cannot write storage');
      stored = value;
    },
    removeItem(name) {
      assert.equal(name, key);
      if (removeFails) throw new Error('Cannot remove storage');
      stored = null;
    },
  };
  const window = {
    localStorage: storage,
    addEventListener(type, callback) { windowListeners[type] = callback; },
    location: { reload() { reloads += 1; } },
    dataLayer: {
      push(event) {
        assert.equal(window.njobKarrotMeasurementAllowed(), true);
        if (pushFails) throw new Error('Cannot push');
        events.push(Object.fromEntries(Reflect.ownKeys(event).map((name) => [name, event[name]])));
      },
    },
  };
  const document = {
    addEventListener(type, callback) { pageListeners[type] = callback; },
    getElementById: (id) => id === 'karrot-first-visit' ? notice : null,
    querySelectorAll: (selector) => nodes[selector] ?? [],
  };
  if (!hasDataLayer) delete window.dataLayer;
  runInNewContext(readFileSync(scriptPath, 'utf8'), { window, document }, { filename: 'js/karrot-measurement.js' });
  const initialAllowed = window.njobKarrotMeasurementAllowed();
  const initialEvents = hasDataLayer ? [...events] : JSON.parse(JSON.stringify(window.dataLayer));
  pageListeners.DOMContentLoaded();
  return {
    initialAllowed,
    allowed: window.njobKarrotMeasurementAllowed,
    events, initialEvents, notice, allow, deny, refresh, status,
    saved: () => stored,
    reloads: () => reloads,
    otherTab(value) {
      stored = value;
      windowListeners.storage({ key, newValue: value, storageArea: storage });
    },
  };
}

test('the landing links to settings and loads its local consent gate ahead of GTM', () => {
  assert.match(html, /<footer\b[^>]*>[\s\S]*?<a href="#karrot-settings">광고 측정 설정<\/a>/);
  assert.match(html, /<h2 id="karrot-settings" tabindex="-1">/);
  const gate = html.indexOf('<script src="js/karrot-measurement.js"></script>');
  assert.ok(gate >= 0 && gate < html.indexOf('<!-- Google Tag Manager -->'));
});

test('first visit defaults OFF and shows the non-modal choice', () => {
  const page = fixture();
  assert.equal(page.initialAllowed, false);
  assert.equal(page.notice.hidden, false);
  assert.equal(page.saved(), null);
  assert.deepEqual(page.events, []);
});

test('first refusal saves OFF without dispatch and stays OFF on return', () => {
  const page = fixture();
  page.deny.click();
  assert.equal(page.allowed(), false);
  assert.equal(page.saved(), 'denied');
  assert.deepEqual(page.events, []);
  const returning = fixture({ stored: page.saved() });
  assert.equal(returning.initialAllowed, false);
  assert.equal(returning.notice.hidden, true);
  assert.deepEqual(returning.events, []);
});

test('OFF to ON dispatches one event-only push and repeat clicks do not duplicate it', () => {
  const page = fixture();
  page.allow.click();
  page.allow.click();
  assert.equal(page.allowed(), true);
  assert.equal(page.saved(), 'allowed');
  assert.deepEqual(page.events, [optIn]);
});

test('returning with saved consent pushes once before DOM initialization', () => {
  const page = fixture({ stored: 'allowed' });
  assert.equal(page.initialAllowed, true);
  assert.equal(page.notice.hidden, true);
  assert.deepEqual(page.initialEvents, [optIn]);
  assert.deepEqual(page.events, [optIn]);
});

test('saved consent can create the queue before GTM has loaded', () => {
  const page = fixture({ stored: 'allowed', hasDataLayer: false });
  assert.deepEqual(page.initialEvents, [optIn]);
});

test('revocation is immediately OFF and only asks for manual refresh after application', () => {
  const page = fixture({ stored: 'allowed' });
  page.deny.click();
  assert.equal(page.allowed(), false);
  assert.equal(page.saved(), 'denied');
  assert.deepEqual(page.events, [optIn]);
  assert.equal(page.refresh.hidden, false);
  assert.equal(page.reloads(), 0);
  assert.match(html, /상담 신청이 끝난 뒤 브라우저에서 이 페이지를 새로고침/);
});

test('explicitly allowing again after revocation dispatches once more', () => {
  const page = fixture({ stored: 'allowed' });
  page.deny.click();
  page.deny.click();
  page.allow.click();
  assert.equal(page.allowed(), true);
  assert.equal(page.refresh.hidden, true);
  assert.deepEqual(page.events, [optIn, optIn]);
});

test('unreadable storage is initially OFF', () => {
  const page = fixture({ stored: 'allowed', readFails: true });
  assert.equal(page.initialAllowed, false);
  assert.deepEqual(page.events, []);
});

test('failed opt-in write keeps measurement OFF', () => {
  const page = fixture({ writeFails: true });
  page.allow.click();
  assert.equal(page.allowed(), false);
  assert.deepEqual(page.events, []);
  assert.match(page.status.textContent, /저장/);
});

test('failed deny write removes the stale permission if storage can still delete it', () => {
  const page = fixture({ stored: 'allowed', writeFails: true });
  page.deny.click();
  assert.equal(page.allowed(), false);
  assert.equal(page.saved(), null);
  assert.equal(page.refresh.hidden, false);
});

test('unpersistable revocation keeps this page OFF and asks the visitor to retry', () => {
  const page = fixture({ stored: 'allowed', writeFails: true, removeFails: true });
  page.deny.click();
  assert.equal(page.allowed(), false);
  assert.deepEqual(page.events, [optIn]);
  assert.equal(page.refresh.hidden, true);
  assert.equal(page.reloads(), 0);
  assert.match(page.status.textContent, /저장/);
});

test('revocation from another tab stops measurement here without dispatch', () => {
  const page = fixture({ stored: 'allowed' });
  page.otherTab('denied');
  assert.equal(page.allowed(), false);
  assert.deepEqual(page.events, [optIn]);
  assert.equal(page.refresh.hidden, false);
});

test('explicit refusal overrides a newer permission in storage while this tab is already OFF', () => {
  const page = fixture({ stored: 'allowed' });
  page.otherTab('denied');
  page.otherTab('allowed');
  assert.equal(page.allowed(), false);
  page.deny.click();
  assert.equal(page.saved(), 'denied');
  assert.deepEqual(page.events, [optIn]);
});

test('a throwing dataLayer does not interfere with the stored choice', () => {
  const page = fixture({ pushFails: true });
  page.allow.click();
  assert.equal(page.allowed(), true);
  assert.equal(page.saved(), 'allowed');
  page.deny.click();
  assert.equal(page.allowed(), false);
});
