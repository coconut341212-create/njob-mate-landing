import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../js/apply.js', import.meta.url), 'utf8');
const erp = 'https://erp.example.invalid/apply';
const sheet = 'https://sheet.example.invalid/backup';
const accepted = [{ event: 'njob_application_accepted' }];

async function submitSample({
  status = 201, result = { ok: true }, badJson = false, website = '',
  utm = '', storedUtm = null, close = false, pushFails = false, hasDataLayer = true,
} = {}) {
  const events = [];
  const requests = [];
  const unexpectedRequests = [];
  let pushAttempts = 0;
  const dataLayer = {
    push(event) {
      pushAttempts += 1;
      if (pushFails) throw new Error('dataLayer unavailable');
      events.push(event);
    },
  };
  const window = {
    NJOB_REGIONS: { 부산: ['해운대구'] },
    NJOB_ERP_ENDPOINT: erp,
    NJOB_APPLY_ENDPOINT: sheet,
    ...(hasDataLayer ? { dataLayer } : {}),
  };

  const ignore = () => {};
  const classList = { add: ignore, remove: ignore, toggle: ignore };
  const submit = { classList, setAttribute: ignore, firstElementChild: {} };
  const need = {};
  const stage = {
    querySelector(selector) {
      return { '.ap-q': { focus: ignore }, '[name=website]': { value: website } }[selector];
    },
    contains: (element) => element === submit,
  };
  const rootNodes = {
    '#ap-stage': stage,
    '.ap-bar i': { style: {}, parentNode: { setAttribute: ignore } },
    '.ap-count': {},
    '[data-a=back]': { style: {} },
    '.ap-body': {},
  };
  const listeners = {};
  const root = {
    hidden: true, classList,
    querySelector: (selector) => rootNodes[selector],
    addEventListener: (type, callback) => { listeners[type] = callback; },
  };
  const ids = { apply: root, 'ap-submit': submit, 'ap-need': need, 'ap-name-err': {}, 'ap-phone-err': {} };
  const document = {
    getElementById: (id) => ids[id],
    documentElement: { classList },
    addEventListener: ignore,
  };

  // Supply only fixture URLs and a mock fetch. Hold the ERP response until after closing the modal.
  let resolveResponse;
  const response = new Promise((resolve) => { resolveResponse = resolve; });
  runInNewContext(source, {
    window, document, URLSearchParams,
    location: { search: '?apply=5' + utm, origin: 'https://landing.example.invalid', pathname: '/' },
    sessionStorage: { getItem: () => storedUtm, setItem: ignore },
    fetch(url, options) {
      requests.push({ url, method: options.method });
      if (url === erp) return response;
      if (url === sheet) return Promise.resolve();
      unexpectedRequests.push(url);
      return Promise.reject(new Error('Unexpected mock request'));
    },
  }, { filename: 'js/apply.js' });

  const click = (dataset) => listeners.click({
    target: { closest: () => ({ dataset, parentNode: { children: [] } }) },
  });
  listeners.input({ target: { id: 'ap-name', value: 'Sample Tester' } });
  listeners.input({ target: { id: 'ap-phone', value: '01000000000' } });
  click({ a: 'yn', k: 'privacy', v: '1' });
  click({ a: 'yn', k: 'marketing', v: '1' });
  click({ a: 'submit' });
  assert.equal(submit.disabled, true);
  assert.equal(pushAttempts, 0);
  assert.equal(window.dataLayer?.length ?? 0, 0);
  if (close) click({ a: 'close' });
  resolveResponse({
    status,
    ok: status >= 200 && status < 300,
    json: async () => {
      if (badJson) throw new SyntaxError('invalid JSON');
      return result;
    },
  });
  await new Promise((done) => setImmediate(done));

  assert.deepEqual(unexpectedRequests, []);
  assert.deepEqual(requests.filter(({ url }) => url === erp), [{ url: erp, method: 'POST' }]);
  const pushed = hasDataLayer ? events : window.dataLayer ?? [];
  return {
    // Keep all own keys, including undefined values, when copying across VM realms.
    events: Array.from(pushed, (event) =>
      Object.fromEntries(Reflect.ownKeys(event).map((key) => [key, event[key]]))),
    pushAttempts,
    backups: requests.filter(({ url }) => url === sheet).length,
    done: stage.innerHTML.includes('상담 신청이 접수되었어요'),
    receipt: stage.innerHTML.includes('처리 완료되었습니다'),
    hidden: root.hidden,
    error: need.textContent,
    disabled: submit.disabled,
  };
}

test('201 emits once with only the event key and preserves backup and success', async () => {
  const result = await submitSample({ utm: '&utm_source=daangn' });
  assert.deepEqual(result.events, accepted);
  assert.equal(result.pushAttempts, 1);
  assert.equal(result.backups, 1);
  assert.equal(result.done, true);
  assert.equal(result.receipt, true);
});

test('201 still emits after the modal closes while awaiting ERP', async () => {
  const result = await submitSample({ close: true });
  assert.deepEqual(result.events, accepted);
  assert.equal(result.hidden, true);
  assert.equal(result.done, false);
  assert.equal(result.backups, 1);
});

test('creates a dataLayer queue when absent', async () => {
  const result = await submitSample({ hasDataLayer: false });
  assert.deepEqual(result.events, accepted);
});

for (const [label, options, backups, done, receipt] of [
  ['duplicate 200', { status: 200 }, 0, true, false],
  ['bot 202', { status: 202 }, 0, true, false],
  ['HTTP 500', { status: 500 }, 0, false, false],
  ['bad JSON', { badJson: true }, 0, false, false],
  ['non-boolean result.ok', { result: { ok: 'true' } }, 0, false, false],
  ['201 with honeypot', { website: 'sample.invalid' }, 0, true, false],
  ['201 with mixed-case and padded internal_test UTM', { utm: '&utm_source=%20InTeRnAl_TeSt%20' }, 1, true, true],
  ['201 with saved internal_test UTM', { storedUtm: '{"utm_source":" INTERNAL_TEST "}' }, 1, true, true],
]) {
  test(label + ' emits nothing and preserves the existing result', async () => {
    const result = await submitSample(options);
    assert.deepEqual(result.events, []);
    assert.equal(result.pushAttempts, 0);
    assert.equal(result.backups, backups);
    assert.equal(result.done, done);
    assert.equal(result.receipt, receipt);
    if (!done) {
      assert.match(result.error, /일시적인 오류/);
      assert.equal(result.disabled, false);
    }
  });
}

test('a thrown dataLayer push still allows sheet backup and success receipt', async () => {
  const result = await submitSample({ pushFails: true });
  assert.equal(result.pushAttempts, 1);
  assert.deepEqual(result.events, []);
  assert.equal(result.backups, 1);
  assert.equal(result.done, true);
  assert.equal(result.receipt, true);
  assert.equal(result.error, '');
});
