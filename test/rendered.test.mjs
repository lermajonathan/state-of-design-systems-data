import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveBackground, evaluateText, evaluateFocus, evaluateFocusCandidates, summariseReading } from '../scripts/lib/rendered.mjs';

test('the page is white under fully transparent layers', () => {
  assert.equal(effectiveBackground(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']), 'rgb(255, 255, 255)');
});

test('the nearest opaque layer wins', () => {
  assert.equal(effectiveBackground(['rgb(0, 0, 0)', 'rgb(255, 255, 255)']), 'rgb(0, 0, 0)');
});

test('translucent layers are composited over the ones below', () => {
  assert.equal(effectiveBackground(['rgba(0, 0, 0, 0.5)', 'rgb(255, 255, 255)']), 'rgb(128, 128, 128)');
});

test('normal text needs 4.5:1', () => {
  const r = evaluateText({ color: 'rgb(118, 118, 118)', backgrounds: ['rgb(255, 255, 255)'], fontSize: 16, fontWeight: 400 });
  assert.equal(r.ratio, 4.54);
  assert.equal(r.threshold, 4.5);
  assert.equal(r.passes, true);
});

test('large text needs 3:1', () => {
  const r = evaluateText({ color: 'rgb(148, 148, 148)', backgrounds: ['rgb(255, 255, 255)'], fontSize: 24, fontWeight: 400 });
  assert.equal(r.threshold, 3);
  assert.equal(r.passes, true);
});

test('bold text from 18.66px counts as large', () => {
  assert.equal(evaluateText({ color: '#000', backgrounds: ['#fff'], fontSize: 18.67, fontWeight: 700 }).threshold, 3);
});

const plain = { outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', boxShadow: 'none', borderColor: 'rgb(200, 200, 200)' };

test('an added outline is the indicator, measured against the surrounding background', () => {
  const after = { ...plain, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: 'rgb(0, 95, 204)' };
  const r = evaluateFocus({ before: plain, after, outer: ['rgb(255, 255, 255)'] });
  assert.equal(r.visible, true);
  assert.equal(r.via, 'outline');
  assert.equal(r.passes, true);
  assert.ok(r.ratio > 3);
});

test('a changed box-shadow is the indicator when there is no outline', () => {
  const after = { ...plain, boxShadow: 'rgb(255, 255, 255) 0px 0px 0px 2px, rgb(220, 220, 220) 0px 0px 0px 4px' };
  const r = evaluateFocus({ before: plain, after, outer: ['rgb(255, 255, 255)'] });
  assert.equal(r.via, 'box-shadow');
  assert.equal(r.passes, false);
});

test('a changed border colour is the last fallback', () => {
  const r = evaluateFocus({ before: plain, after: { ...plain, borderColor: 'rgb(0, 0, 0)' }, outer: ['rgb(255, 255, 255)'] });
  assert.equal(r.via, 'border');
  assert.equal(r.passes, true);
});

test('no change on focus means no visible indicator', () => {
  const r = evaluateFocus({ before: plain, after: plain, outer: ['rgb(255, 255, 255)'] });
  assert.deepEqual(r, { visible: false, via: null, ratio: null, passes: false });
});

test('the first candidate that changes on focus is the indicator', () => {
  const ring = { ...plain, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: 'rgb(0, 0, 0)' };
  const r = evaluateFocusCandidates([
    { where: 'element', before: plain, after: plain, outer: ['#fff'] },
    { where: 'next::before', before: plain, after: ring, outer: ['#fff'] },
  ]);
  assert.equal(r.where, 'next::before');
  assert.equal(r.passes, true);
});

test('no candidate changing means not visible', () => {
  const r = evaluateFocusCandidates([{ where: 'element', before: plain, after: plain, outer: ['#fff'] }]);
  assert.equal(r.visible, false);
  assert.equal(r.where, null);
});

test('a visually hidden candidate is skipped even if its outline changes', () => {
  const ring = { ...plain, outlineStyle: 'auto', outlineWidth: '1px', outlineColor: 'rgb(0, 0, 0)' };
  const r = evaluateFocusCandidates([
    { where: 'element', hidden: true, before: plain, after: ring, outer: ['#fff'] },
    { where: 'previous', before: plain, after: { ...plain, boxShadow: 'rgb(0, 0, 0) 0px 0px 0px 3px' }, outer: ['#fff'] },
  ]);
  assert.equal(r.where, 'previous');
  assert.equal(r.via, 'box-shadow');
});

test('a reading becomes one result row', () => {
  const reading = {
    label: 'Link', url: 'https://x', focused: true,
    text: { color: 'rgb(0, 0, 0)', backgrounds: ['rgb(255, 255, 255)'], fontSize: 16, fontWeight: 400, sample: 'Go' },
    focus: [{ where: 'element', before: plain, after: { ...plain, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: 'rgb(0, 0, 0)' }, outer: ['rgb(255, 255, 255)'] }],
  };
  assert.deepEqual(summariseReading('demo', 'link', reading), {
    system: 'demo', component: 'link', url: 'https://x', text_ratio: 21, text_threshold: 4.5, text_passes: true,
    focus_visible: true, focus_via: 'outline', focus_where: 'element', focus_ratio: 21, focus_passes: true,
  });
});

test('text with no characters is not measured', () => {
  const reading = { url: 'u', focused: true, text: { color: '#000', backgrounds: ['#fff'], fontSize: 16, fontWeight: 400, sample: '' }, focus: [] };
  const row = summariseReading('demo', 'text-input', reading);
  assert.equal(row.text_ratio, null);
  assert.equal(row.text_passes, null);
});

test('an empty input is still measured with the colour its value would take', () => {
  const reading = { url: 'u', tag: 'input', focused: true, text: { color: 'rgb(0, 0, 0)', backgrounds: ['rgb(255, 255, 255)'], fontSize: 16, fontWeight: 400, sample: '' }, focus: [] };
  assert.equal(summariseReading('demo', 'text-input', reading).text_ratio, 21);
});

test('a border with no width is not an indicator, even if its colour changes', () => {
  const none = { ...plain, borderStyle: 'none', borderWidth: '0px' };
  const r = evaluateFocus({ before: none, after: { ...none, borderColor: 'rgb(0, 0, 0)' }, outer: ['#fff'] });
  assert.equal(r.visible, false);
});

test('a pseudo-element with no content is never painted, so it is skipped', () => {
  const ghost = { ...plain, content: 'none' };
  const ring = { ...plain, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: 'rgb(0, 0, 0)' };
  const r = evaluateFocusCandidates([
    { where: 'element::before', before: ghost, after: { ...ghost, borderColor: 'rgb(0, 0, 0)' }, outer: ['#fff'] },
    { where: 'parent', before: plain, after: ring, outer: ['#fff'] },
  ]);
  assert.equal(r.where, 'parent');
  assert.equal(r.via, 'outline');
});

test('a fully transparent outline gives way to the box-shadow that is actually painted', () => {
  const after = { ...plain, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: 'rgba(0, 0, 0, 0)', boxShadow: 'rgb(0, 0, 0) 0px 0px 0px 3px' };
  const r = evaluateFocus({ before: plain, after, outer: ['#fff'] });
  assert.equal(r.via, 'box-shadow');
  assert.equal(r.ratio, 21);
});

test('only transparent colours changing means no visible indicator', () => {
  const after = { ...plain, boxShadow: 'rgba(0, 0, 0, 0) 0px 0px 0px 3px', borderColor: 'rgba(0, 0, 0, 0)' };
  assert.equal(evaluateFocus({ before: plain, after, outer: ['#fff'] }).visible, false);
});

test('a faint shadow does not hide a border that does reach 3:1', () => {
  const base = { outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', borderStyle: 'solid', borderWidth: '1px' };
  const r = evaluateFocus({
    before: { ...base, boxShadow: 'none', borderColor: 'rgb(217, 217, 217)' },
    after: { ...base, boxShadow: 'rgba(5, 145, 255, 0.1) 0px 0px 0px 2px', borderColor: 'rgb(22, 119, 255)' },
    outer: ['rgb(255, 255, 255)'],
  });
  assert.deepEqual(r, { visible: true, via: 'border', ratio: 4.1, passes: true });
});

test('a ring painted with lab() colours in a box-shadow is read', () => {
  const base = { outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', borderStyle: 'solid', borderWidth: '0px', borderColor: 'rgb(0, 0, 0)' };
  const r = evaluateFocus({
    before: { ...base, boxShadow: 'none' },
    after: { ...base, boxShadow: 'lab(100 0 0) 0px 0px 0px 2px, lab(54.2905 80.8049 69.891) 0px 0px 0px 4px' },
    outer: ['lab(100 0 0)'],
  });
  assert.deepEqual(r, { visible: true, via: 'box-shadow', ratio: 4, passes: true });
});

test('a ring painted with color() in a box-shadow is read', () => {
  const base = { outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', borderStyle: 'none', borderWidth: '0px', borderColor: 'rgb(0, 0, 0)' };
  const r = evaluateFocus({
    before: { ...base, boxShadow: 'none' },
    after: { ...base, boxShadow: 'color(display-p3 0 0 0) 0px 0px 0px 2px' },
    outer: ['rgb(255, 255, 255)'],
  });
  assert.deepEqual(r, { visible: true, via: 'box-shadow', ratio: 21, passes: true });
});
