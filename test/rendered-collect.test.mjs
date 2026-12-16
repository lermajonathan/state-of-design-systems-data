import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../scripts/rendered-collect.js', import.meta.url), 'utf8');

const base = {
  outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', boxShadow: 'none',
  borderTopColor: 'rgb(0, 0, 0)', borderTopStyle: 'none', borderTopWidth: '0px', backgroundColor: 'rgba(0, 0, 0, 0)',
  color: 'rgb(0, 0, 0)', fontSize: '14px', fontWeight: '400', opacity: '1', visibility: 'visible',
  clip: 'auto', clipPath: 'none', overflow: 'visible', content: 'none',
};

function node(tag, { style = {}, size = [16, 16], text = '', children = [] } = {}) {
  const n = {
    nodeType: 1, tagName: tag.toUpperCase(), style: { ...base, ...style }, children, parentElement: null,
    nextElementSibling: null, previousElementSibling: null, id: '', textContent: text,
    childNodes: text ? [{ nodeType: 3, textContent: text }] : [],
    getBoundingClientRect: () => ({ width: size[0], height: size[1] }),
    matches: (sel) => sel.split(',').some((s) => s.trim().startsWith(tag)),
    closest: () => null, querySelectorAll: () => [], scrollIntoView() {}, focus() {},
  };
  children.forEach((c, i) => { c.parentElement = n; c.previousElementSibling = children[i - 1] || null; c.nextElementSibling = children[i + 1] || null; });
  return n;
}

async function collect(el) {
  const window = {};
  const context = vm.createContext({
    window, setTimeout, location: { href: 'u' },
    document: { activeElement: null, querySelector: () => null },
    getComputedStyle: (n) => n.style,
  });
  vm.runInContext(source, context);
  await window.sodsStart(el, 'x');
  return JSON.parse(await window.sodsEnd());
}

// <label><span visually-hidden><input></span><div><div box></div></div></label>
function hiddenCheckbox() {
  const input = node('input', { size: [13, 13] });
  const wrapper = node('span', { size: [1, 1], style: { clip: 'rect(0px, 0px, 0px, 0px)', clipPath: 'inset(50%)', overflow: 'hidden' }, children: [input] });
  const box = node('div');
  const frame = node('div', { children: [box] });
  node('label', { children: [wrapper, frame] });
  return { input, box };
}

test('an input inside a visually hidden wrapper is reported as hidden', async () => {
  const { input } = hiddenCheckbox();
  const reading = await collect(input);
  assert.equal(reading.focus[0].hidden, true);
});

test('the box drawn next to the hidden wrapper is a focus candidate', async () => {
  const { input, box } = hiddenCheckbox();
  input.focus = () => { box.style = { ...box.style, outlineStyle: 'solid', outlineWidth: '2px' }; };
  const reading = await collect(input);
  const hit = reading.focus.find((c) => c.where === 'parent-next-child');
  assert.equal(hit.after.outlineStyle, 'solid');
  assert.equal(hit.hidden, false);
});

test('an input moved off the left edge of the page is reported as hidden', async () => {
  const input = node('input', { size: [13, 13] });
  input.getBoundingClientRect = () => ({ width: 13, height: 13, right: -16690 });
  node('div', { children: [input] });
  const reading = await collect(input);
  assert.equal(reading.focus[0].hidden, true);
});

test('a ring painted on the first child is a focus candidate', async () => {
  const inner = node('span', { text: 'Account' });
  const tab = node('button', { children: [inner] });
  tab.firstElementChild = inner;
  tab.focus = () => { inner.style = { ...inner.style, outlineStyle: 'solid', outlineWidth: '2px' }; };
  const reading = await collect(tab);
  assert.equal(reading.focus.find((c) => c.where === 'child')?.after.outlineStyle, 'solid');
});

test('the text of a role=checkbox button is the one of its label', async () => {
  const box = node('button');
  box.matches = (sel) => sel.includes('[role=checkbox]');
  const words = node('div', { text: 'Agree to terms' });
  const label = node('label', { children: [box, words] });
  label.querySelectorAll = () => [box, words];
  box.closest = (sel) => (sel === 'label' ? label : null);
  const reading = await collect(box);
  assert.equal(reading.text.sample, 'Agree to terms');
});
