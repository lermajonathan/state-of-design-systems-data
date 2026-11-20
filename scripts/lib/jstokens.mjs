// A1: contrast of colour pairs read from theme files that export plain constants (Carbon: `export const textPrimary = '#161616'`).
// The pair rule is read from Carbon's own token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';
import { measureAtlassianThemes } from './atlassian.mjs';
import { measureGovukTheme, measureUswdsTheme } from './scssthemes.mjs';
import { measureSpectrumThemes } from './spectrum.mjs';
import { measureUtrechtThemes } from './utrecht.mjs';
import { measureAgdsTheme } from './agds.mjs';
import { measureBaseWebThemes } from './baseweb.mjs';
import { measureBlueprintThemes } from './blueprint.mjs';
import { measureChakraThemes } from './chakra.mjs';
import { measureMuiThemes } from './mui.mjs';
import { measureOrbitTheme } from './orbit.mjs';
import { measurePajamasThemes } from './pajamas.mjs';
import { measureRadixThemes } from './radix.mjs';
import { measureSaltTheme } from './salt.mjs';
import { measureShadcnTheme } from './shadcn.mjs';
import { measureWebAwesomeThemes } from './webawesome.mjs';
import { measureWixTheme } from './wix.mjs';
import { measureWonderBlocksThemes } from './wonderblocks.mjs';
import { measureZendeskTheme } from './zendesk.mjs';
import { measurePrimeuixThemes } from './primeuix.mjs';
import { measureClarityThemes } from './clarity.mjs';
import { measureCloudscapeThemes } from './cloudscape.mjs';
import { measureCmsTheme } from './cms.mjs';
import { measureGcdsTheme } from './gcds.mjs';
import { measureHerouiThemes } from './heroui.mjs';
import { measureDsfrThemes } from './dsfr.mjs';
import { measureEuiThemes } from './eui.mjs';

/** `export const name = 'value'` lines as name to value. Comments, imports and non-string exports are ignored. */
export function parseExportedColors(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^export const (\w+)\s*=\s*(['"])(.*?)\2\s*;?\s*$/);
    if (m) out[m[1]] = m[3];
  }
  return out;
}

const PAGE_TEXT = /^text(?:Primary|Secondary|Helper|Error)$/;
const PAGE_BACKGROUNDS = ['background', 'layer01'];
const EMPHASIS_FILLS = ['backgroundBrand'];

/** Pairs the names themselves state: text on the page and first layer, textOnColor on emphasis fills, textInverse on the inverse background. */
export function declareCamelPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = [];
  for (const text of names.filter((n) => PAGE_TEXT.test(n))) {
    for (const bg of PAGE_BACKGROUNDS) if (all.has(bg)) out.push(pair(text, bg, bg === 'background' ? 'page' : 'layer'));
  }
  if (all.has('textOnColor')) for (const bg of EMPHASIS_FILLS) if (all.has(bg)) out.push(pair('textOnColor', bg, 'emphasis'));
  if (all.has('textInverse') && all.has('backgroundInverse')) out.push(pair('textInverse', 'backgroundInverse', 'inverse'));
  return out;
}

const fileOf = (files, theme) => files.find((f) => f.path.split('/').pop() === `${theme}.js`);

/** Light and dark come from the named default theme files only; the other themes are B3, not A1. */
export function measureThemeObjects(files, { light, dark }) {
  const lightFile = fileOf(files, light);
  if (!lightFile) return { measurable: false, light: null, dark: null };
  const read = (f) => {
    const values = parseExportedColors(f.text);
    return { values, sources: Object.fromEntries(Object.keys(values).map((n) => [n, { file: f.path }])) };
  };
  const l = read(lightFile);
  const pairs = declareCamelPairs(Object.keys(l.values));
  const lightRows = pairs.length > 0 ? measureMode(l.values, pairs, l.sources) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const darkFile = fileOf(files, dark);
  const d = darkFile ? read(darkFile) : null;
  return { measurable: true, light: lightRows, dark: d ? measureMode(d.values, pairs, d.sources) : null };
}

// Fluent 2: `@fluentui/tokens` keeps palettes (`grey`, `brandWeb`) and alias files that point into them (`colorNeutralForeground1: grey[14]`).
// The files are read as text, never executed.
const PALETTE_BLOCK = /export const (\w+)\s*=\s*\{([^}]*)\}/g;
const PALETTE_ENTRY = /['"`]?(\w+)['"`]?\s*:\s*(['"`])(.*?)\2/g;

/** Palettes as name to {key: value}, plus plain colour constants (`white`) as name to value. Quotes or backticks. */
export function parsePalettes(text) {
  const out = {};
  for (const m of text.matchAll(PALETTE_BLOCK)) {
    out[m[1]] = Object.fromEntries([...m[2].matchAll(PALETTE_ENTRY)].map((e) => [e[1], e[3]]));
  }
  for (const m of text.matchAll(/export const (\w+)\s*=\s*(['"`])(.*?)\2\s*;/g)) out[m[1]] = m[3];
  return out;
}

/** Alias tokens as name to colour: `palette[key]`, a plain constant, or `brand[key]` from the chosen brand. Anything else is left out. */
export function resolveAliasTokens(text, palettes, brandName) {
  const out = {};
  for (const m of text.matchAll(/^\s*(\w+):\s*(\w+)(?:\[(\w+)\])?\s*,?\s*$/gm)) {
    const [, name, ref, key] = m;
    const table = ref === 'brand' ? palettes[brandName] : palettes[ref];
    const value = key === undefined ? table : table?.[key];
    if (typeof value === 'string') out[name] = value;
  }
  return out;
}

const FLUENT_TEXT = /^colorNeutralForeground[123]$|^colorBrandForegroundLink$/;
const FLUENT_BACKGROUNDS = [['colorNeutralBackground1', 'page'], ['colorNeutralBackground2', 'layer']];

/** Pairs the names state: neutral text and the brand link on the page and card backgrounds, OnBrand on the brand fill, inverted on the inverted background. Base tokens only. */
export function declareFluentPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = [];
  for (const text of names.filter((n) => FLUENT_TEXT.test(n))) {
    for (const [bg, role] of FLUENT_BACKGROUNDS) if (all.has(bg)) out.push(pair(text, bg, role));
  }
  if (all.has('colorNeutralForegroundOnBrand') && all.has('colorBrandBackground')) out.push(pair('colorNeutralForegroundOnBrand', 'colorBrandBackground', 'emphasis'));
  if (all.has('colorNeutralForegroundInverted') && all.has('colorNeutralBackgroundInverted')) out.push(pair('colorNeutralForegroundInverted', 'colorNeutralBackgroundInverted', 'inverse'));
  return out;
}

const endsWith = (files, suffix) => files.find((f) => f.path.endsWith(suffix));

/** Web light and web dark from the alias files `lightColor.js` and `darkColor.js` (Teams and high-contrast files are other themes, B3). */
export function measureFluentThemes(files, { brand }) {
  const colors = endsWith(files, 'global/colors.js');
  const brands = endsWith(files, 'global/brandColors.js');
  const lightFile = endsWith(files, 'alias/lightColor.js');
  if (!colors || !brands || !lightFile) return { measurable: false, light: null, dark: null };
  const palettes = parsePalettes(`${colors.text}\n${brands.text}`);
  const read = (f) => {
    const values = resolveAliasTokens(f.text, palettes, brand);
    return { values, sources: Object.fromEntries(Object.keys(values).map((n) => [n, { file: f.path }])) };
  };
  const l = read(lightFile);
  const pairs = declareFluentPairs(Object.keys(l.values));
  const lightRows = pairs.length > 0 ? measureMode(l.values, pairs, l.sources) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const darkFile = endsWith(files, 'alias/darkColor.js');
  const d = darkFile ? read(darkFile) : null;
  return { measurable: true, light: lightRows, dark: d ? measureMode(d.values, pairs, d.sources) : null };
}

/**
 * Systems whose tokens ship as JavaScript, with the package, the files to read and the default light and dark themes (DECISIONES.md).
 * `pin` is the one exception to "newest stable version on or before the capture day": @fluentui/tokens has no stable release,
 * so Fluent 2 uses the exact version the stable @fluentui/react-theme@9.2.2 depends on.
 */
export const THEME_OBJECTS = {
  carbon: { kind: 'constants', package: '@carbon/themes', files: /^js\/generated\/themes\/(?:white|g10|g90|g100)\.js$/, light: 'white', dark: 'g100' },
  atlassian: { kind: 'atlassian', package: '@atlaskit/tokens', files: /^dist\/esm\/artifacts\/tokens-raw\/atlassian-(?:light|dark)\.js$/, light: 'atlassian-light', dark: 'atlassian-dark' },
  spectrum: { kind: 'spectrum', package: '@adobe/spectrum-tokens', files: /^dist\/json\/variables\.json$/ },
  govuk: { kind: 'govuk', package: 'govuk-frontend', files: /^dist\/govuk\/settings\/_colours-(?:palette--internal|functional)\.scss$/ },
  uswds: { kind: 'uswds', package: '@uswds/uswds', files: /^packages\/uswds-core\/src\/styles\/(?:settings\/_settings-color|tokens\/color\/_[\w-]+)\.scss$/ },
  eui: { kind: 'eui', package: '@elastic/eui-theme-borealis', files: /^lib\/eui_theme_borealis_(?:light|dark)\.json$/ },
  dsfr: { kind: 'dsfr', package: '@gouvfr/dsfr', files: /^dist\/(?:core\/core|scheme\/scheme)\.css$/ },
  heroui: { kind: 'heroui', package: '@heroui/styles', files: /^dist\/themes\/default\/variables\.css$/ },
  gcds: { kind: 'gcds', package: '@gcds-core/tokens', files: /^build\/web\/css\/global\/color\.css$/ },
  cms: { kind: 'cms', package: '@cmsgov/design-system', files: /^dist\/css\/core-theme\.css$/ },
  cloudscape: { kind: 'cloudscape', package: '@cloudscape-design/design-tokens', files: /^index-visual-refresh\.json$/ },
  clarity: { kind: 'clarity', package: '@cds/core', files: /^styles\/(?:module\.tokens|theme\.dark)\.css$/ },
  primereact: { kind: 'primeuix', package: '@primeuix/themes', files: /^dist\/aura\/base\/index\.mjs$/ },
  pajamas: { kind: 'pajamas', package: '@gitlab/ui', files: /^src\/tokens\/build\/css\/tokens(?:\.dark)?\.css$/ },
  'radix-themes': { kind: 'radix', package: '@radix-ui/themes', files: /^tokens\/(?:base|colors\/(?:gray|indigo))\.css$/ },
  'zendesk-garden': { kind: 'zendesk', package: '@zendeskgarden/react-theming', files: /^dist\/esm\/elements\/(?:palette|theme)\/index\.js$/ },
  'wonder-blocks': { kind: 'wonderblocks', package: '@khanacademy/wonder-blocks-tokens', files: /^dist\/css\/vars\.css$/ },
  wix: { kind: 'wix', package: '@wix/design-system', files: /^dist\/statics\/tokens-default\.global\.css$/ },
  webawesome: { kind: 'webawesome', package: '@awesome.me/webawesome', files: /^dist\/styles\/(?:themes\/default|color\/palettes\/default|color\/variants\/(?:brand|neutral|success|warning|danger))\.css$/ },
  shadcn: { kind: 'shadcn', source: 'repo', files: /^apps\/v4\/registry\/themes\.ts$/ },
  salt: { kind: 'salt', package: '@salt-ds/theme', files: /^css\/theme\.css$/ },
  orbit: { kind: 'orbit', package: '@kiwicom/orbit-design-tokens', files: /^dist\/index\.js$/ },
  mui: { kind: 'mui', package: '@mui/material', files: /^(?:styles\/createPalette|colors\/(?:common|blue|purple|red|orange|lightBlue|green))\.js$/ },
  chakra: { kind: 'chakra', package: '@chakra-ui/react', files: /^dist\/esm\/theme\/(?:semantic-)?tokens\/colors\.js$/ },
  blueprint: { kind: 'blueprint', package: '@blueprintjs/core', files: /^lib\/css\/blueprint-design-tokens\.css$/ },
  'base-web': { kind: 'baseweb', package: 'baseui', files: /^(?:tokens\/color-primitive-tokens|themes\/(?:light|dark)-theme\/color-(?:foundation|semantic)-tokens)\.js$/ },
  agds: { kind: 'agds', package: '@ag.ds-next/react', files: /^src\/core\/goldTheme\.ts$/ },
  nlds: { kind: 'utrecht', package: '@utrecht/design-tokens', files: /^dist\/(?:dark\/)?index\.css$/ },
  'fluent-2': { kind: 'fluent', package: '@fluentui/tokens', pin: '1.0.0-alpha.24', files: /^lib\/(?:global\/(?:colors|brandColors)|alias\/(?:light|dark)Color)\.js$/, brand: 'brandWeb' },
};

const MEASURERS = { fluent: measureFluentThemes, atlassian: measureAtlassianThemes, govuk: measureGovukTheme, spectrum: measureSpectrumThemes, uswds: measureUswdsTheme, utrecht: measureUtrechtThemes, agds: measureAgdsTheme, baseweb: measureBaseWebThemes, blueprint: measureBlueprintThemes, chakra: measureChakraThemes, mui: measureMuiThemes, orbit: measureOrbitTheme, pajamas: measurePajamasThemes, radix: measureRadixThemes, salt: measureSaltTheme, shadcn: measureShadcnTheme, webawesome: measureWebAwesomeThemes, wix: measureWixTheme, wonderblocks: measureWonderBlocksThemes, zendesk: measureZendeskTheme, primeuix: measurePrimeuixThemes, clarity: measureClarityThemes, cloudscape: measureCloudscapeThemes, cms: measureCmsTheme, gcds: measureGcdsTheme, heroui: measureHerouiThemes, dsfr: measureDsfrThemes, eui: measureEuiThemes, constants: measureThemeObjects };
export const measureThemeFiles = (files, config) => MEASURERS[config.kind](files, config);
