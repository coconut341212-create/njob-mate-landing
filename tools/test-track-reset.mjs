import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../js/track.js', import.meta.url), 'utf8');

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function loadTracker() {
  const window = {
    addEventListener() {},
    sessionStorage: createStorage(),
    localStorage: createStorage(),
  };
  const document = {
    readyState: 'complete',
    addEventListener() {},
    getElementById: () => null,
    documentElement: { classList: { add() {} } },
  };
  const pending = [];
  runInNewContext(source, {
    window,
    document,
    location: { search: '?ab_hero_copy=B' },
    URLSearchParams,
    setTimeout: (callback) => pending.push(callback),
    setInterval() {},
  }, { filename: 'js/track.js' });
  pending.forEach((callback) => callback());
  return window;
}

function assertCleared(event, keys) {
  for (const key of keys) {
    assert.ok(Object.hasOwn(event, key), `${event.event} must explicitly clear ${key}`);
    assert.equal(event[key], undefined, `${event.event}.${key}`);
  }
}

test('clears section and lead values between events', () => {
  const { dataLayer, njTrack } = loadTracker();
  njTrack('section_view', { section: 'hero', section_order: 1 });
  njTrack('generate_lead', { lead_event_id: 'x', form_id: 'apply' });
  njTrack('engaged_time', { engaged_seconds: 10 });
  njTrack('apply_close', { step: 3, completed: false, via: 'esc' });

  const [, section, lead, engaged, close] = dataLayer;
  assertCleared(lead, ['section', 'section_order']);
  assertCleared(engaged, ['lead_event_id', 'form_id']);
  assert.deepEqual(Array.from(dataLayer, (event) => event.event), [
    'landing_view', 'section_view', 'generate_lead', 'engaged_time', 'apply_close',
  ]);
  assert.deepEqual([section.section, section.section_order], ['hero', 1]);
  assert.deepEqual([lead.lead_event_id, lead.form_id], ['x', 'apply']);
  assert.equal(engaged.engaged_seconds, 10);
  assert.deepEqual([close.step, close.completed, close.via], [3, false, 'esc']);
  assert.ok(dataLayer.every((event) => event.landing_version === 'v1'));
});

test('clears all mapped keys on landing and preserves existing value filters', () => {
  const { dataLayer, njTrack } = loadTracker();
  assertCleared(dataLayer[0], [
    'placement', 'section', 'section_order', 'step', 'step_name', 'option_field',
    'option_value', 'percent', 'engaged_seconds', 'faq_item', 'calc_tab', 'entry',
    'error_field', 'consent_item', 'consent_value', 'missing', 'completed', 'via',
    'exp_id', 'exp_variant', 'lead_event_id', 'form_id',
  ]);
  njTrack('section_view', {
    section: '', step: null, via: undefined, section_order: 0,
    extra_value: 'kept', extra_empty: '', extra_null: null, extra_undefined: undefined,
  });
  const event = dataLayer[1];
  assertCleared(event, ['section', 'step', 'via']);
  assert.equal(event.section_order, 0);
  assert.equal(event.extra_value, 'kept');
  for (const key of ['extra_empty', 'extra_null', 'extra_undefined']) {
    assert.equal(Object.hasOwn(event, key), false);
  }
});

test('adds the experiment assignment when a visitor is assigned', () => {
  const { dataLayer, njExperiment, njTrack } = loadTracker();
  assert.equal(Object.hasOwn(dataLayer[0], 'ab_assign'), false);
  assert.equal(njExperiment('hero_copy', ['A', 'B']), 'B');
  njTrack('cta_click', { placement: 'cta_1' });

  const [, experiment, click] = dataLayer;
  assert.deepEqual([experiment.event, experiment.exp_id, experiment.exp_variant], [
    'experiment_view', 'hero_copy', 'B',
  ]);
  assertCleared(click, ['exp_id', 'exp_variant']);
  assert.equal(click.placement, 'cta_1');
  assert.equal(experiment.ab_assign, 'hero_copy=B');
  assert.equal(click.ab_assign, 'hero_copy=B');
  assert.ok(dataLayer.every((event) => event.landing_version === 'v1'));
});
