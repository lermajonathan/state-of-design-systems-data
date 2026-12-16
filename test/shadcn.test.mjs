import test from 'node:test';
import assert from 'node:assert/strict';
import { readShadcnTheme, declareShadcnPairs, measureShadcnTheme } from '../scripts/lib/shadcn.mjs';

// Same shape as `apps/v4/registry/themes.ts` in shadcn-ui/ui: a list of registry themes, each with `cssVars.light` and `cssVars.dark`, quoted keys for hyphenated names.
const THEMES = `import { type RegistryItem } from "shadcn/schema"

export const THEMES: RegistryItem[] = [
  {
    name: "neutral",
    title: "Neutral",
    type: "registry:theme",
    cssVars: {
      light: {
        background: "oklch(1 0 0)",
        foreground: "oklch(0.145 0 0)",
        card: "oklch(1 0 0)",
        "card-foreground": "oklch(0.145 0 0)",
        popover: "oklch(1 0 0)",
        "popover-foreground": "oklch(0.145 0 0)",
        primary: "oklch(0.205 0 0)",
        "primary-foreground": "oklch(0.985 0 0)",
        secondary: "oklch(0.97 0 0)",
        "secondary-foreground": "oklch(0.205 0 0)",
        muted: "oklch(0.97 0 0)",
        "muted-foreground": "oklch(0.556 0 0)",
        accent: "oklch(0.97 0 0)",
        "accent-foreground": "oklch(0.205 0 0)",
        destructive: "oklch(0.577 0.245 27.325)",
        border: "oklch(0.922 0 0)",
        radius: "0.625rem",
      },
      dark: {
        background: "oklch(0.145 0 0)",
        foreground: "oklch(0.985 0 0)",
        card: "oklch(0.205 0 0)",
        "card-foreground": "oklch(0.985 0 0)",
        popover: "oklch(0.205 0 0)",
        "popover-foreground": "oklch(0.985 0 0)",
        primary: "oklch(0.922 0 0)",
        "primary-foreground": "oklch(0.205 0 0)",
        secondary: "oklch(0.269 0 0)",
        "secondary-foreground": "oklch(0.985 0 0)",
        muted: "oklch(0.269 0 0)",
        "muted-foreground": "oklch(0.708 0 0)",
        accent: "oklch(0.269 0 0)",
        "accent-foreground": "oklch(0.985 0 0)",
        destructive: "oklch(0.704 0.191 22.216)",
        border: "oklch(1 0 0 / 10%)",
      },
    },
  },
  {
    name: "stone",
    title: "Stone",
    type: "registry:theme",
    cssVars: {
      light: {
        background: "oklch(0.5 0 0)",
        foreground: "oklch(0.5 0 0)",
      },
      dark: {
        background: "oklch(0.5 0 0)",
        foreground: "oklch(0.5 0 0)",
      },
    },
  },
]`;
const files = (text = THEMES, path = 'apps/v4/registry/themes.ts') => [{ path, text }];

test('only the neutral theme is read, per mode, with hyphenated keys unquoted and the CSS custom-property form', () => {
  const light = readShadcnTheme(THEMES, 'light');
  const dark = readShadcnTheme(THEMES, 'dark');
  assert.equal(light['--background'].value, 'oklch(1 0 0)');
  assert.equal(light['--muted-foreground'].value, 'oklch(0.556 0 0)');
  assert.equal(dark['--background'].value, 'oklch(0.145 0 0)');
  assert.equal(dark['--border'].value, 'oklch(1 0 0 / 10%)');
  assert.equal(light['--radius'], undefined);
  assert.notEqual(light['--foreground'].value, 'oklch(0.5 0 0)', 'stone is not read');
  assert.equal(typeof light['--foreground'].line, 'number');
});

test('shadcn rule: X-foreground on X for card, popover, primary, secondary, muted and accent, plus foreground on background; 7 pairs', () => {
  const pairs = declareShadcnPairs(Object.keys(readShadcnTheme(THEMES, 'light')));
  assert.equal(pairs.length, 7);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  const page = pairs.filter((p) => p.background_role === 'page');
  assert.deepEqual(page.map((p) => [p.text, p.background]), [['--foreground', '--background']]);
  assert.ok(!pairs.some((p) => /destructive|border/.test(p.text + p.background)));
});

test('measured in light and dark from the one registry file', () => {
  const result = measureShadcnTheme(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 7);
  assert.equal(result.dark.pairs.length, 7);
  const muted = result.light.pairs.find((p) => p.text === '--muted-foreground' && p.background === '--muted');
  assert.ok(muted.ratio > 4.3 && muted.ratio < 4.4, `ratio ${muted.ratio}`);
  assert.equal(muted.text_source.file, 'apps/v4/registry/themes.ts');
  assert.equal(typeof muted.background_source.line, 'number');
  const dark = result.dark.pairs.find((p) => p.text === '--foreground' && p.background === '--background');
  assert.ok(dark.ratio > 18.9 && dark.ratio < 19, `ratio ${dark.ratio}`);
});

test('no registry file, no neutral theme or unreadable values: not measurable', () => {
  assert.deepEqual(measureShadcnTheme([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureShadcnTheme(files(THEMES, 'apps/v4/app/globals.css')), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureShadcnTheme(files('export const THEMES = []')), { measurable: false, light: null, dark: null });
});
