import test from 'node:test';
import assert from 'node:assert/strict';
import { readChakraObject, resolveChakraColors, declareChakraPairs, measureChakraThemes } from '../scripts/lib/chakra.mjs';

// Same shapes as `dist/esm/theme/tokens/colors.js` and `.../semantic-tokens/colors.js` in @chakra-ui/react.
const TOKENS = `"use strict";
import { defineTokens } from '../../styled-system/config.js';

const colors = defineTokens.colors({
  transparent: { value: "transparent" },
  black: { value: "#09090B" },
  white: { value: "#FFFFFF" },
  whiteAlpha: {
    50: { value: "rgba(255, 255, 255, 0.04)" }
  },
  gray: {
    50: { value: "#fafafa" },
    400: { value: "#a1a1aa" },
    600: { value: "#52525b" },
    950: { value: "#111111" }
  }
});
`;
const SEMANTIC = `"use strict";
import { defineSemanticTokens } from '../../styled-system/config.js';

const semanticColors = defineSemanticTokens.colors({
  bg: {
    DEFAULT: {
      value: { _light: "{colors.white}", _dark: "{colors.black}" }
    },
    panel: {
      value: { _light: "{colors.white}", _dark: "{colors.gray.950}" }
    },
    subtle: {
      value: { _light: "{colors.gray.50}", _dark: "{colors.gray.950}" }
    }
  },
  fg: {
    DEFAULT: {
      value: { _light: "{colors.black}", _dark: "{colors.gray.50}" }
    },
    muted: {
      value: { _light: "{colors.gray.600}", _dark: "{colors.gray.400}" }
    },
    subtle: {
      value: { _light: "{colors.gray.400}", _dark: "{colors.gray.400}" }
    },
    error: {
      value: { _light: "{colors.gray.400}", _dark: "{colors.gray.50}" }
    }
  }
});
`;
const files = (sem = SEMANTIC) => [
  { path: '@chakra-ui/react@3.38.0/dist/esm/theme/tokens/colors.js', text: TOKENS },
  { path: '@chakra-ui/react@3.38.0/dist/esm/theme/semantic-tokens/colors.js', text: sem },
];

test('the object literal is read as data, with numeric and DEFAULT keys', () => {
  const colors = readChakraObject(TOKENS);
  assert.equal(colors.black.value, '#09090B');
  assert.equal(colors.gray['400'].value, '#a1a1aa');
  const sem = readChakraObject(SEMANTIC);
  assert.equal(sem.bg.DEFAULT.value._dark, '{colors.black}');
});

test('semantic tokens resolve in each mode through the colour tokens; non-colour values are left out', () => {
  const light = resolveChakraColors(readChakraObject(TOKENS), readChakraObject(SEMANTIC), 'light');
  assert.equal(light.bg, '#FFFFFF');
  assert.equal(light['fg.muted'], '#52525b');
  const dark = resolveChakraColors(readChakraObject(TOKENS), readChakraObject(SEMANTIC), 'dark');
  assert.equal(dark['bg.panel'], '#111111');
  assert.equal(dark.fg, '#fafafa');
});

test('chakra rule: fg tones other than subtle on bg and bg.panel', () => {
  const pairs = declareChakraPairs(['bg', 'bg.panel', 'bg.subtle', 'fg', 'fg.muted', 'fg.subtle', 'fg.error', 'fg.inverted']);
  assert.deepEqual(pairs.map((p) => `${p.text}>${p.background}`), ['fg>bg', 'fg>bg.panel', 'fg.muted>bg', 'fg.muted>bg.panel', 'fg.error>bg', 'fg.error>bg.panel']);
  assert.deepEqual(pairs.map((p) => p.background_role), ['page', 'surface', 'page', 'surface', 'page', 'surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareChakraPairs(['fg']), []);
});

test('light and dark are measured from the same two files', () => {
  const r = measureChakraThemes(files());
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 6);
  assert.equal(r.dark.pairs.length, 6);
  const text = r.light.pairs.find((p) => p.text === 'fg' && p.background === 'bg');
  assert.ok(text.ratio > 19.8 && text.ratio < 20);
  assert.equal(text.text_source.file.endsWith('semantic-tokens/colors.js'), true);
  const err = r.light.pairs.find((p) => p.text === 'fg.error' && p.background === 'bg');
  assert.ok(err.ratio < 4.5);
});

test('missing or unreadable files are unread, not zero', () => {
  assert.deepEqual(measureChakraThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureChakraThemes(files('const x = nothing')).measurable, false);
});
