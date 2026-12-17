# Methodology

State of Design Systems 2026 measures 40 public design systems against one
rubric. This file is that rubric. It was committed before any system was
measured, and the git history of this file is the record of that.

- Capture window: November 2026.
- Author: Jonathan Lerma.
- Corrections: open an issue in this repository with the system, the data
  point, and a source. Confirmed errors are fixed and logged in `CHANGELOG.md`.

## 1. What gets measured

Each system is measured from a fixed snapshot:

- the commit at the head of the default branch of its public repository on the
  capture date, and
- the latest stable version of its main package(s) on the npm registry on the
  capture date.

The repository, packages, commit, version and capture date for every system are
recorded in `data/systems.json`. Every data point carries its own source URL.
Systems whose source is not on a reachable public repository are measured from
their published packages and documentation only.

Pance, the author's own design system, is measured with the same rubric and
reported separately. It is excluded from every distribution, count and
comparison.

## 2. Inclusion criteria

A system is included only if all five hold on the capture date:

1. Public documentation, and code or a published package that can be inspected.
2. At least one release or commit in the previous 12 months
   (on or after 2025-11-12).
3. At least 20 components.
4. Inspectable tokens or theme (CSS custom properties, JSON, Sass variables or
   equivalent).
5. An identifiable maintainer (company, government body or community).

Candidates that fail are replaced and the reason is logged in `DECISIONES.md`.

## 3. Rules that apply to every data point

- A value that cannot be measured is recorded as `not_measurable` with a
  reason. It is never recorded as zero and never imputed.
- A sub-score that does not apply to a system (for example, TypeScript types in
  a CSS-only package) is recorded as `not_applicable`.
- A dimension score is `points earned / points measurable x 100`, rounded to
  the nearest integer. `not_measurable` and `not_applicable` sub-scores are
  left out of both sides. If fewer than half of a dimension's points are
  measurable, the dimension is reported as `not_measurable`.
- There is no overall score and no overall ranking. Results are reported as
  per-dimension profiles and distributions.
- Nothing outside this rubric is measured. If the rubric has to change after
  measurement starts, the change is made in a new commit, logged in
  `DECISIONES.md`, and applied to all systems.
- No code or tokens from the audited systems are copied into this repository.
  Only measurements are stored.

## 4. Dimensions

### A. Accessibility (100 points)

| ID | Sub-score | Points | How it is measured |
|---|---|---|---|
| A1 | Contrast of semantic token pairs | 40 | Share of text/background and non-text/background pairs that meet WCAG 2.2 AA (4.5:1 for text, 3:1 for non-text UI such as input borders, icons and focus indicators), computed from the token values in the snapshot. Light and dark are computed separately and averaged. A system with no dark mode is scored on light only. |
| A2 | Automated accessibility tests in CI | 20 | 20: an accessibility test tool (axe-core, jest-axe, vitest-axe, @axe-core/playwright, pa11y, IBM accessibility-checker, Storybook a11y test runner or equivalent) is present and is run by a CI workflow in the repository. 10: the tool is present but no CI workflow runs it. 0: none found. `not_measurable` when the repository or its CI configuration is not public. |
| A3 | Accessibility guidance per component | 20 | For a fixed sample of 10 components (Button, Checkbox, Modal, Tabs, Select, Tooltip, Accordion, Text input, Table, Toast), the share of those the system ships whose documentation page has accessibility guidance (keyboard interaction, ARIA or screen-reader notes). Points = 20 x share. |
| A4 | User preference media features | 20 | Presence in the shipped styles or component source of: `prefers-reduced-motion` (8), `color-scheme` or `prefers-color-scheme` (6), `forced-colors` or a documented high-contrast mode (6). |

Pair selection for A1, in order:

1. Pairs the system itself declares (for example `on-primary` on `primary`,
   documented pairing tables, or foreground/background tokens of the same
   component).
2. Otherwise, each semantic text token (default, secondary or muted, link,
   on-accent, status text) against the default page background and the default
   surface token.

Tokens for disabled states are excluded, as WCAG exempts inactive components.
If a system has no semantic layer to pair, A1 is `not_measurable`. The pairs
used for each system, and which of the two rules produced them, are stored
with the result.

APCA lightness contrast (Lc) is computed for the same pairs and reported
separately. It is not part of the score.

### B. Token architecture (100 points)

| ID | Sub-score | Points | How it is measured |
|---|---|---|---|
| B1 | Format | 20 | 20: tokens authored in the Design Tokens Community Group format (`$value`, `$type`). 15: another structured source (JSON, YAML or typed objects) transformed by Style Dictionary or an equivalent build. 10: hand-authored CSS custom properties or Sass variables only. 0: no tokens. |
| B2 | Layers | 30 | 10 each for a primitive (raw values), semantic (purpose-named aliases) and component (per-component) layer. |
| B3 | Modes | 20 | Light and dark (8), high contrast (4), density or size (4), multiple brands or themes (4). |
| B4 | Categories | 20 | 2 each for: colour, typography, spacing, sizing, radius, border width, shadow or elevation, motion, z-index, breakpoints. |
| B5 | Source of truth | 10 | 10: one declared source from which platform outputs are generated. 5: tokens exist in code without a generation step. `not_measurable` when the source is not public. |

### C. Component coverage (100 points)

Coverage is the share of the 60 reference patterns in
`data/reference/component-patterns.json` that the system provides.
The pattern names and aliases come from The Component Gallery
(component.gallery, by Iain Bean), captured on 2026-11-12.

- A pattern is covered when the system ships a stable, documented component
  that matches the pattern name or one of its aliases. Matching ignores case,
  spacing and hyphenation.
- Deprecated components do not count. Experimental, beta or "labs" components
  are counted separately and are not part of the score.
- A new alias found during measurement is added to the reference file in its
  own commit, logged in `DECISIONES.md`, and re-applied to every system.
- The total number of components each system ships is reported next to the
  score. It is not part of the score.

Points = 100 x patterns covered / 60.

### D. Health and governance (100 points)

| ID | Sub-score | Points | How it is measured |
|---|---|---|---|
| D1 | Licence | 15 | 15: OSI-approved licence. 8: custom or source-available licence. 0: no licence found. |
| D2 | Release cadence | 20 | How often the main package ships, not how healthy the project is: stable releases from 2025-11-12 to the capture date. 12 or more: 20. 4 to 11: 15. 1 to 3: 10. Commits but no release: 5. |
| D3 | Versioning | 15 | 15: valid semantic versions and a stated versioning policy. 10: valid semantic versions, no stated policy. 0: neither. |
| D4 | Changelog | 15 | 15: changelog or release notes cover the latest stable release. 8: a changelog exists but does not cover it. 0: none. |
| D5 | Contribution guide | 15 | 15: a contribution guide in the repository or documentation. 0: none found. |
| D6 | Public decision records | 20 | 20: public records with rationale (ADRs, RFCs, a decision log). 10: a public roadmap or proposal process without recorded decisions. 0: none found. |

### E. Developer experience and AI readiness (100 points)

| ID | Sub-score | Points | How it is measured |
|---|---|---|---|
| E1 | ES modules | 20 | The main package ships ES modules (`exports`, `module` or `"type": "module"`). `not_applicable` for packages with no JavaScript. |
| E2 | TypeScript types | 20 | 20: types bundled in the package. 10: types through a separate `@types` package. 0: none. `not_applicable` for packages with no JavaScript. |
| E3 | Right-to-left support | 15 | 15: RTL support is documented. 8: not documented, but logical properties or RTL styles are present in the shipped styles. 0: none found. |
| E4 | Localisation of built-in text | 15 | 15: a documented way to translate the strings components ship with (locale provider, message bundles). 8: strings can only be replaced one prop at a time. 0: none found. `not_applicable` when components ship no built-in strings. |
| E5 | AI readiness | 30 | 10 each for: an `llms.txt` served by the documentation site, an official MCP server, an official agent skill or agent instructions file. |

Package size (tarball and unpacked bytes from `npm pack`) is reported for the
main package. It is not part of the score, because size depends on how many
components a package contains.

AI readiness is also reported as a plain count: how many of the 40 systems have
an `llms.txt`, an MCP server, or an agent skill.

### How the rules are applied

These notes were added before measurement started. They narrow how the tables
above are read; they do not change any point value.

- **Main package.** D1, D2, D3, E1, E2 and package size are read from one
  package per system, named in `data/systems.json` (`main_package`). Where a
  system publishes one package per component, the button package stands for
  the rest.
- **A1, level of pairs.** Declared pairs are taken at the semantic level. Pairs
  between component tokens are used only when a system declares none at the
  semantic level.
- **A1, what is stored.** For each pair: the two token names, whether it is
  text or non-text, the WCAG ratio and the APCA Lc. Token values are not
  stored. They can be read from the pinned package or commit.
- **C, mapping.** Each pattern is mapped to at most one component, and each
  component to at most one pattern. The mapped component must do the job the
  pattern describes, and its name must be the pattern name or a registered
  alias.
- **D1.** A public-domain dedication (for example CC0) counts with the
  OSI-approved licences. When the registry only points at a licence file, the
  file is read and classified by hand.
- **E1 and E2.** Read from the package manifest and from the files in the
  published tarball (entry file syntax, declaration files).
- **Evidence.** Every observation carries at least one source URL. The record
  format is described in `data/observations/README.md`.

## 5. Rendered measurements

Token arithmetic cannot show what a browser paints. For a sample of 9 systems
(4 companies, 2 governments, 3 libraries, drawn by `scripts/sample.mjs` with
the fixed seed `sods-2026`), the documentation examples of Button, Text input,
Link, Checkbox and Tabs are opened in a browser to record the computed text
contrast and whether a focus indicator is visible and meets 3:1.
When several things change on focus on the same node (outline, shadow,
border), the first one in that order that reaches 3:1 is recorded; if none does,
the first one painted.
These results are reported next to the token results. They are not part of any
score.

Exception: DSFR's documentation site asks for a human verification, which was
not completed or bypassed. Its readings come from the example pages shipped in
`@gouvfr/dsfr@1.15.4`, served locally and rendered in headless Chromium with the
same collector and real key presses (`scripts/rendered-package.mjs`). They are
not the pages of the public documentation site.

## 6. Cross-verification

A second, independent pass re-measures 10 systems drawn with the seed
`sods-2026-verify`. Discrepancy is the share of sub-score values that differ
between the two passes. If it is above 5% for a group of systems measured
together, the whole group is re-measured.

## 7. Limits

- Scores describe public artefacts on the capture date. They say nothing about
  internal tooling, private repositories or how a system is used in products.
- Token contrast is a property of token values, not of every way a team can
  combine them.
- A1 pairs come from two different rules: pairs the system declares, or pairs
  derived from its semantic text and background tokens. The two are not
  strictly comparable. The rule used for each system is stored with its result
  (`pair_rule`: `declared` or `derived`) and shown wherever A1 is reported.
- A1 declared pairs are read from the token names (`on-X` on `X`, `X-foreground`
  on `X`) unless the system publishes a pairing table, which then takes
  precedence. Each declared pair stores `declared_via`: `name` or `docs`. Pairs
  on icon, border, outline or stroke tokens are non-text (3:1); the rest are
  text (4.5:1).
- A1 reads the default light and dark theme only. Files for high-contrast,
  colour-blind, tritanopia, dimmed and brand themes are other themes (B3) and are
  left out, except folders named light, dark or default. A file in a dark folder
  or with dark in its name is the dark theme; a file named light is the light
  theme even where a selector or media query mentions dark. `light-dark()` gives
  light its first colour and dark its second. A dark result is stored only when
  a token of a measured pair is overridden for dark. Declared pairs are taken
  from tokens of the package's own prefix, or from bare names (two segments or
  fewer).
- When a system declares pairs, only those are measured; the derived text-on-page
  pairs are not added. A system whose declared pairs sit on filled surfaces only
  (Primer: `onEmphasis` on emphasis backgrounds) is therefore not measured on
  body text over the page background.
- A1 counts every pair a system declares, including its hover, clicked and other
  interactive states. Only disabled tokens are left out. A system that publishes
  its states as tokens therefore has more pairs, and weighs more in its own
  share, than one that computes them in CSS. A failure shared by several states
  is counted once per state.
- A1 reads Carbon from the JavaScript theme files of `@carbon/themes`
  (`white` as light, `g100` as dark; `g10` and `g90` are other themes). Carbon
  does not name pairs as `on-X` on `X`, so the pairs come from this reading of
  its token names, which is ours and not Carbon's table: `textPrimary`,
  `textSecondary`, `textHelper` and `textError` on `background` and `layer01`;
  `textOnColor` on `backgroundBrand`; `textInverse` on `backgroundInverse`.
  Disabled and placeholder text are left out. `textOnColor` on `supportError`
  is not used: in the dark theme that colour is meant for text and not as a fill.
  If Carbon publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Fluent 2 from `@fluentui/tokens`, the package that holds the values
  of `webLightTheme` and `webDarkTheme`. It has no stable release, so it is
  pinned to `1.0.0-alpha.24`, the exact version the stable
  `@fluentui/react-theme@9.2.2` depends on. This is the only package in A1 that
  is not the newest stable version on the capture day. The files are read as
  text, not run. Pairs come from Fluent's token names, our reading and not a
  Fluent table, on base tokens only (no Hover, Pressed, Selected or Disabled):
  `colorNeutralForeground1`, `2`, `3` and `colorBrandForegroundLink` on
  `colorNeutralBackground1` and `2`; `colorNeutralForegroundOnBrand` on
  `colorBrandBackground`; `colorNeutralForegroundInverted` on
  `colorNeutralBackgroundInverted`. Teams and high-contrast themes are other
  themes. If Fluent publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Atlassian from `@atlaskit/tokens` (newest stable version on the
  capture day), in `dist/esm/artifacts/tokens-raw/atlassian-light.js` and
  `atlassian-dark.js`. Each file is a JSON array of resolved tokens; it is parsed
  as data, not run. Increased-contrast, legacy, future and brand-refresh themes
  are other themes. Atlassian does not publish a pair table (its
  `*-token-value-for-contrast-check.js` files list seven tokens for custom
  themes and are not used), so the pairs come from this reading of its token
  names, which is ours: `color.text`, `color.text.subtle`, `color.text.subtlest`,
  `color.text.danger` and `color.link` on `elevation.surface` and
  `elevation.surface.raised`; `color.text.inverse` on `color.background.brand.bold`.
  Disabled text and the sunken and overlay surfaces are left out. In the light
  theme the page and raised surfaces are both white, so those pairs repeat the
  same ratio. If Atlassian publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads GOV.UK from the SCSS inside `govuk-frontend` itself:
  `dist/govuk/settings/_colours-palette--internal.scss` (the palette) and
  `_colours-functional.scss` (the functional colours, each one a palette name and
  variant). The files are read as text; Sass is not compiled, so a project that
  overrides `$govuk-functional-colours` is not seen. GOV.UK publishes no pair
  table, so the pairs come from this reading of its names, which is ours:
  `text`, `secondary-text`, `link`, `link-visited`, `link-hover`, `link-active`
  and `error` on `body-background`; `surface-text` on `surface-background`;
  `inverse-text` on `brand`; `focus-text` on `focus`. `print-text` is left out.
  It has one light theme, so there is no dark reading. If GOV.UK publishes a
  pair table, it replaces this reading (`declared_via: docs`).
- A1 reads USWDS from the SCSS inside `@uswds/uswds` itself:
  `packages/uswds-core/src/styles/settings/_settings-color.scss` (the default
  theme settings) and the system palettes in `tokens/color/_<family>.scss`. A
  setting such as `$theme-link-color: "primary"` is followed through the theme
  alias (`$theme-color-primary: "blue-60v"`) to the palette (`blue`, vivid, 60).
  Files are read as text and Sass is not compiled, so a project that changes the
  theme settings is not seen. USWDS publishes no pair table, so the pairs come
  from this reading of its names, which is ours: `theme-text-color` and the four
  `theme-link-*` colours on `theme-body-background-color`; `theme-text-reverse-color`
  and the three `theme-link-reverse-*` colours on `theme-color-base-darker`,
  the background `usa-dark-background` puts them on. It has one light theme, so
  there is no dark reading. If USWDS publishes a pair table, it replaces this
  reading (`declared_via: docs`).
- A1 reads Spectrum from `@adobe/spectrum-tokens@15.7.0` (newest stable on the
  capture day), file `dist/json/variables.json`, read as JSON data. Spectrum 2
  (`@react-spectrum/s2`, the main package) imports its colours from that package
  at build time but does not declare it as a dependency, and it was not in the
  original package list: it was added for A1 only, which is an exception to
  «the packages listed for each system». A token has a value per colour theme;
  light and dark are read, the wireframe theme is not. Spectrum publishes no pair
  table, so the pairs come from this reading of its token names, which is ours:
  `heading-color`, `body-color`, `neutral-subdued-content-color-default`,
  `accent-content-color-default` and `negative-content-color-default` on
  `background-base-color` and `background-layer-1-color`. Content on filled
  backgrounds (`white` on `accent-background-color-default`) is not paired,
  because no token name states it. If Spectrum publishes a pair table, it
  replaces this reading (`declared_via: docs`).
- A1 reads NLDS from `@utrecht/design-tokens@8.1.0` (newest stable on the capture
  day, a companion package of the Utrecht library), files `dist/index.css`
  (light) and `dist/dark/index.css` (dark), read as plain CSS custom properties
  and never compiled. Almost all its colours are component tokens that sit on
  their own backgrounds, so only the system level is paired, as for Atlassian and
  Carbon: `document-color` and the five `link-*` colours (`link`, `hover`,
  `focus`, `active`, `visited`) on `document-background-color`. Component tokens
  (`heading-*`, `blockquote-content`, `code-block`, `mark`, `link-social`,
  buttons, alerts) are not paired, so NLDS is not read on its components. NLDS
  does publish a pair table, on its basis-tokens page (e.g. `color-default` on
  `bg-default` at 4.5:1, `border-default` on `bg-default` at 3:1), but for the
  `basis.color.<goal>.*` tokens, which `@utrecht/design-tokens@8.1.0` does not
  contain (it defines `--utrecht-*` only). The table is therefore not applied: the
  token list stays our reading of the Utrecht names (`declared_via: name`), and
  mapping the table onto Utrecht names would be ours, not NLDS's.
- A1 `declared_via: docs` is empty on 20 Nov 2026. A survey of the pages of 14
  systems (Carbon, Paste, USWDS, GOV.UK, Gestalt, Primer, Atlassian, Spectrum,
  Material 3, Salt, PatternFly, Lightning, DSFR and NLDS) found no table of
  token pairs for the packages we measure: they give rules (USWDS grade gap,
  DSFR index gap of 500), prose (Paste) or ratios per component and state
  (DSFR), and NLDS's table covers tokens outside the measured package. The other
  27 systems were not surveyed.
- A1 reads AgDS from `@ag.ds-next/react@1.36.0` (newest stable on the capture
  day, the main package), file `src/core/goldTheme.ts`, its default theme (GOLD),
  read as text and never run. The `ag-branding` and `daff-branding` themes are
  other brands and are not read here. The theme has `light*` and `dark*` colours
  with semantic names. AgDS publishes no pair table, so the pairs come from this
  reading of its names, which is ours: `ForegroundText`, `ForegroundMuted` and
  `ForegroundAction` on `BackgroundBody` (page) and `BackgroundShade` (default
  surface), in light and in dark. `BackgroundBodyAlt` and `BackgroundShadeAlt`
  (alternative box backgrounds) and `ForegroundFocus` (a focus colour, not text)
  are not paired. If AgDS publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Base Web from `baseui@18.2.0` (newest stable on the capture day, the
  main package), default light and dark themes (the `Move` themes are other
  themes and are not read). Its colours are compiled CommonJS: primitive literals
  in `tokens/color-primitive-tokens.js`, a foundation file per theme
  (`themes/{light,dark}-theme/color-foundation-tokens.js`) and a semantic file per
  theme (`color-semantic-tokens.js`). The files are read as text, never run, and
  a semantic entry counts only if it is a plain reference to the foundation or to
  a primitive; computed values (`hexToRgb(...)`) are left out. Base Web publishes
  no pair table, so the pairs come from this reading of its names, which is ours:
  `contentPrimary`, `contentSecondary` and `contentTertiary` on
  `backgroundPrimary` (page) and `backgroundSecondary` (default surface). The
  brand pairs (`brandContentOn*` on `brandBackground*`) and the inverse pairs are
  not paired. If Base Web publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Blueprint from `@blueprintjs/core@6.22.0` (newest stable on the
  capture day, the main package), file `lib/css/blueprint-design-tokens.css`,
  plain CSS custom properties read as text. Light is `:root`; dark is
  `[data-bp-color-scheme=dark], .bp6-dark`, which redefines only the default
  surface and the default text tone, so the other tones keep their light value in
  dark. The `@supports (color: oklch(from ...))` blocks recompute some colours
  with relative colour syntax, which this reading does not evaluate: those
  declarations are not plain colours and are left out, so the plain value stands
  (a browser with that support may show slightly different colours). Blueprint
  publishes no pair table, so the pairs come from this reading of its names,
  which is ours: `typography-color-default-rest`, `-muted`, `-primary-rest`,
  `-success-rest`, `-warning-rest` and `-danger-rest` on
  `surface-background-color-default-rest`. Hover, active and disabled tones, and
  `intent-*-foreground` on `intent-*-rest` (text on filled intents), are not
  paired. If Blueprint publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Chakra from `@chakra-ui/react@3.38.0` (newest stable on the capture
  day, the main package), files `dist/esm/theme/tokens/colors.js` (colour scale)
  and `dist/esm/theme/semantic-tokens/colors.js` (semantic `fg.*` and `bg.*` with
  `_light` and `_dark` values that point at the scale). They are JavaScript object
  literals, turned into JSON and parsed as data, never run. Chakra publishes no
  pair table, so the pairs come from this reading of its names, which is ours:
  `fg`, `fg.muted`, `fg.error`, `fg.warning`, `fg.success` and `fg.info` on `bg`
  (page) and `bg.panel` (surface), in light and in dark. `fg.subtle`, which Chakra
  designs as low-emphasis text, and `fg.inverted` are not paired, and neither are
  the coloured backgrounds (`bg.error`...). In light, `bg` and `bg.panel` are both
  white, so each ratio repeats and weighs twice in the mean. If Chakra publishes a
  pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Clarity from `@cds/core@6.17.0` (newest stable on the capture day),
  files `styles/module.tokens.css` (light, `:root`) and `styles/theme.dark.css`
  (dark, `[cds-theme~=dark]`), plain CSS custom properties read as text. The main
  package, `@clr/angular@18.5.0`, ships no CSS: its styles come from `@clr/ui`
  (a peer dependency listed for A4 only, decision 119), so A1 reads the listed
  package that carries the same colour tokens. The companion-package rule
  (a name with `tokens`, `primitives`, `theme` or `css`) is extended to this one
  package. `@cds/core` is older (February 2026) than the Angular package
  (November 2026): the values that were compared match, but not all were. Clarity
  publishes no pair table, so the pairs come from this reading of its names,
  which is ours: `alias-typography-color-200`, `-300`, `-400`, `-450`, `-500` and
  `alias-typography-link-color` on `alias-object-container-background` (surface)
  and `alias-object-app-background` (page). `alias-typography-color-100` (white in
  light, black in dark: text on filled backgrounds) and the status tones are not
  paired. If Clarity publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Cloudscape from `@cloudscape-design/design-tokens@3.0.117` (newest
  stable on the capture day, a listed companion package), file
  `index-visual-refresh.json`, parsed as JSON data: each token has a `light` and a
  `dark` value. Cloudscape publishes no pair table, so the pairs come from this
  reading of its names, which is ours: `color-text-body-default`, `-body-secondary`,
  `-heading-default`, `-heading-secondary`, `-link-default` and
  `-status-error|success|warning|info|inactive` on `color-background-layout-main`.
  The surface tokens (`color-background-container-content`, `-container-header`,
  `-input-default`) have exactly the same value as the layout background in both
  modes, so they are not paired again; the form is page only, not page and
  surface. Component tokens (buttons, badges, dropdowns...) and the contexts that
  override tokens inside alerts and flashbars are not paired. If Cloudscape
  publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads CMS from `@cmsgov/design-system@18.2.0` (newest stable on the capture
  day, the main package), file `dist/css/core-theme.css`, plain CSS custom
  properties on `:root` read as text. CMS ships one light theme and no dark theme,
  so there is no dark reading. CMS publishes no pair table, so the pairs come from
  this reading of its names, which is ours: `--color-base`, `--color-muted` and
  `--link__color` on `--color-background`. The inverse family (`--color-base-inverse`,
  `--color-muted-inverse` on `--color-background-inverse`), the status colours
  (`--color-error`, `--color-success`) and the component tokens are not paired. If
  CMS publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads DSFR from `@gouvfr/dsfr@1.15.4` (newest stable on the capture day, the
  main package), files `dist/core/core.css` (light, `:root`) and
  `dist/scheme/scheme.css` (dark, `:root[data-fr-theme=dark]`), plain CSS custom
  properties read as text. The semantic names (`--text-default-grey`,
  `--background-default-grey`) are aliases of colour tokens (`--grey-1000-50`), and
  the dark file redefines the colour tokens, not the aliases, so dark is read when
  a pair token resolves to another value there. DSFR publishes no pair table, so
  the pairs come from this reading of its names, which is ours: `text-default-grey`,
  `-title-grey`, `-label-grey`, `-mention-grey`, `-action-high-blue-france` and
  `text-default-error|success|info|warning` on `background-default-grey` (page)
  and `background-alt-grey` (surface). Disabled text (`text-disabled-grey`) and
  `background-contrast-grey` are not paired. `title-grey` and `label-grey` have the
  same value, so that ratio repeats. If DSFR publishes a pair table, it replaces
  this reading (`declared_via: docs`).
- A1 reads EUI from `@elastic/eui-theme-borealis@8.2.0` (newest stable on the
  capture day), files `lib/eui_theme_borealis_light.json` and
  `lib/eui_theme_borealis_dark.json`, one flat JSON object of theme variables each,
  parsed as data. The main package, `@elastic/eui@123.4.0`, carries no colour
  values and declares Borealis, the default theme, as an exact dependency
  (`8.2.0`); it was not in the package list and was added for A1 only, which is an
  exception to «the packages listed for each system» (like Spectrum and Fluent 2,
  both in Limits). EUI publishes no pair table, so the pairs come from this
  reading of its names, which is ours: `euiColorTextParagraph`, `-Heading`,
  `-Subdued`, `-Primary`, `-Accent`, `-Success`, `-Warning`, `-Danger` and
  `euiLinkColor` on `euiPageBackgroundColor` (page) and
  `euiColorBackgroundBasePlain` (surface), in light and in dark. The disabled
  tone and the neutral, risk and assistance tones (severity and data
  visualization) are not paired. If EUI publishes a pair table, it replaces this
  reading (`declared_via: docs`).
- A1 reads GC Design System from `@gcds-core/tokens@1.6.0` (newest stable on the
  capture day, in the package list), file `build/web/css/global/color.css`: plain
  CSS custom properties on `:root`, parsed as text. It ships one light theme and
  no dark theme, so dark is not read. GCDS publishes no pair table, so the pairs
  come from this reading of its names, which is ours: `--gcds-text-primary`,
  `--gcds-text-secondary`, `--gcds-danger-text`, `--gcds-link-default`,
  `--gcds-link-hover` and `--gcds-link-visited` on `--gcds-bg-white` (page) and
  `--gcds-bg-light` (surface). The light-on-dark tones (`text-light`,
  `link-light`), `disabled-text`, the focus and active tones and the dark and
  primary backgrounds are not paired. If GCDS publishes a pair table, it replaces
  this reading (`declared_via: docs`).
- A1 reads HeroUI from `@heroui/styles@3.2.7` (newest stable on the capture day),
  file `dist/themes/default/variables.css`: CSS custom properties in oklch, light
  on `:root`/`.light` and dark on `.dark`, parsed as text; `color-mix()` tokens
  (the `-soft` and `-hover` families) are not evaluated. The main package,
  `@heroui/react@3.2.7`, carries no colour values and declares `@heroui/styles` as
  an exact dependency; it was not in the package list and was added for A1 only,
  an exception to «the packages listed for each system» (like EUI, Spectrum and
  Fluent 2). HeroUI publishes no pair table, so the pairs come from this reading
  of its names, which is ours: `--foreground` and `--muted` on `--background`
  (page) and `--surface` (surface). The status fills (`--accent`, `--success`,
  `--warning`, `--danger`) and their `-foreground` tones, which HeroUI names as
  pairs, are not measured. If HeroUI publishes a pair table, it replaces this
  reading (`declared_via: docs`).
- A1 reads MUI from `@mui/material@9.5.0` (newest stable on the capture day, the
  main package): `styles/createPalette.js` (default text and background for light
  and dark, and the six default intents) and `colors/*.js` (the scales those
  defaults point at). They are compiled JavaScript read as text, never run. MUI
  publishes no pair table, so the pairs come from this reading of its names, which
  is ours: `text.primary`, `text.secondary` and the `main` of `primary`,
  `secondary`, `error`, `info`, `success` and `warning` on `background.default`
  (page) and `background.paper` (surface), in light and in dark. The translucent
  text (`rgba(0, 0, 0, 0.87)` and `0.6` in light, `0.7` in dark) is composited on
  the background before measuring. `text.disabled`, icons, dividers and the
  `contrastText` of filled intents (computed by `getContrastText` with a threshold
  of 3, not 4.5) are not measured, so buttons are not covered. In both modes
  `background.default` and `background.paper` have the same value, so each ratio
  repeats and weighs twice in the mean. Only the default theme is read; a project
  that calls `createTheme` with its own palette is not seen. If MUI publishes a
  pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Orbit from `@kiwicom/orbit-design-tokens@11.0.0` (newest stable on the
  capture day; already in Orbit's package list, so no exception), file
  `dist/index.js`: palette literals and tokens written as
  `foundation2.palette.<scale>.<tone>`, compiled JavaScript read as text, never
  run. The main package, `@kiwicom/orbit-components@27.7.0`, carries no colour
  values. Orbit ships one light theme and no dark theme, and publishes no token for
  the page background. The pairs come from this reading, which is ours:
  `textPrimaryForeground`, `textSecondaryForeground`, `textInfoForeground`,
  `textSuccessForeground`, `textWarningForeground`, `textCriticalForeground` and
  the link tokens `textLinkPrimaryForeground` and `textLinkSecondaryForeground` on
  `paletteWhite` (surface) and `paletteCloudLight` (#F5F7F9, which we take as the
  page: Orbit does not say so). Link hover and active tones, `textWhite*`, the
  alert tokens and the tinted `*Background` tokens (built with a transparency
  helper) are not paired. The two success and warning results on
  `paletteCloudLight` depend on that reading of the page. If Orbit publishes a
  pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Pajamas from `@gitlab/ui@140.0.2` (newest stable on the capture day,
  the main package; the token files are read from the package), files
  `src/tokens/build/css/tokens.css` (light) and `tokens.dark.css` (dark): plain CSS
  custom properties with `var()` references, parsed as text, each file resolved on
  its own. The generic name derivation does not apply because the names put the
  role before the kind (`--gl-text-color-default`). Pajamas publishes no pair
  table, so the pairs come from this reading of its names, which is ours: the
  seven text tokens `--gl-text-color-default`, `-subtle`, `-strong`, `-link`,
  `-warning`, `-danger` and `-success` on `--gl-background-color-default` (page)
  and `--gl-background-color-subtle` (surface), in light and in dark. Disabled and
  heading text, the overlay and section backgrounds are not paired, and neither are
  the `feedback-*` and `status-*` tokens, which Pajamas does pair by name (text on
  its own background) but which are state tokens, not page text. If Pajamas
  publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads PrimeReact from `@primeuix/themes@3.1.1` (newest stable on the capture
  day), file `dist/aura/base/index.mjs`, the Aura preset. The main package,
  `primereact@11.2.3`, is unstyled and carries no colour values, and does not
  depend on `@primeuix/themes` (the user installs a preset separately); the
  package was not in the package list and was added for A1 only, an exception to
  «the packages listed for each system» (like HeroUI, EUI, Spectrum and Fluent 2).
  The file is a minified JavaScript module whose `primitive` and `semantic`
  objects are scanned and parsed as data, never run; `{path}` aliases and
  `light-dark(light, dark)` values are resolved for each mode. Only Aura is read:
  Lara, Material and Nora are other presets of the same package and are not
  measured, so the result describes Aura, not every PrimeReact theme. PrimeReact
  publishes no pair table, and Aura names no page background, so the pairs come
  from this reading, which is ours: `text.color`, `text.hoverColor`,
  `text.mutedColor` and `text.hoverMutedColor` on `formField.background` (page;
  `surface.0` in light, `surface.950` in dark) and `content.background` (surface).
  In light both backgrounds are white, so each ratio repeats and weighs twice in
  the mean. If PrimeReact publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Radix Themes from `@radix-ui/themes@3.3.0` (newest stable on the capture
  day), the main package, files `tokens/colors/gray.css`, `tokens/colors/indigo.css`
  and `tokens/base.css`. They are plain CSS custom properties parsed as text; only
  the sRGB hex values are read, not the Display P3 copies or the alpha steps.
  Radix publishes no pair table, so the pairs come from this reading, which is
  ours: steps 11 and 12 of `gray` and of `indigo` (the default accent) on
  `--color-background` (page) and `--color-panel-solid` (surface), which are
  `gray-1` and `gray-2` in dark and both white in light. In light both backgrounds
  are white, so each ratio repeats and weighs twice in the mean. Only gray and
  indigo are read: the other 24 accent scales are not measured, so the result
  describes the neutral and the default accent, not every theme a site can
  configure. If Radix publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Salt from `@salt-ds/theme@1.48.0` (newest stable on the capture day),
  file `css/theme.css`, the default theme (`theme-next.css` is not read). The main
  package, `@salt-ds/core`, carries no colour values; the theme package is already
  in Salt's package list, so no exception is needed (the companion-package rule
  applies). The file is plain CSS parsed as text: primitives are `r, g, b` triples
  used as `rgb(var(--salt-color-*-rgb))`, palette tokens are set per mode under
  `.salt-theme[data-mode=light]` and `[data-mode=dark]`, and the system tokens
  under `.salt-theme` point at them with `var()`. Salt publishes no pair table, so
  the pairs come from this reading, which is ours: `content-primary-foreground`
  and `content-secondary-foreground` on `container-primary-background` (page) and
  `container-secondary-background` (surface). The status text tokens
  (`status-*-foreground-informative`) are not paired, so Salt's status text is not
  measured. If Salt publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads shadcn/ui from the repository, not from a package. The main package,
  `shadcn@4.23.0`, is only the CLI and carries no semantic colour values (just
  Tailwind's palette), so the file `apps/v4/registry/themes.ts` is read at the
  pinned commit (`dd41d19`). This is an exception to «the packages listed for each
  system», of source this time (like HeroUI, EUI and PrimeReact, which were
  exceptions of package). The file is TypeScript parsed as text, never run, and
  only the `neutral` theme, the default base colour, is read; `globals.css` in the
  same repository is the theme of the documentation site and is not used.
  shadcn names its pairs `X-foreground` on `X`, so the pairs come from the names:
  `foreground` on `background`, and `card`, `popover`, `primary`, `secondary`,
  `muted` and `accent` with their `-foreground`. `destructive` has no foreground
  token and is not paired. Stone, zinc, mauve, olive, mist and taupe are other
  base colours a user can choose and are not measured, so the result describes the
  default, not every shadcn project. If shadcn publishes a pair table, it replaces
  this reading (`declared_via: docs`).
- A1 reads Web Awesome from `@awesome.me/webawesome@3.14.0` (newest stable on the
  capture day), the main package: `dist/styles/themes/default.css` (a light and a
  dark block, told apart by their `color-scheme`), `dist/styles/color/palettes/default.css`
  and `dist/styles/color/variants/` for brand, neutral, success, warning and danger
  (only the default `:where(:root)` selector). They are plain CSS custom properties
  parsed as text, with `var()` chains and the `white` literal resolved and comments
  dropped. The `awesome` and `shoelace` themes and the other palettes and variants
  are not read, so a site that switches variant or palette gets other values.
  The pairs come from the names: `text-normal`, `text-quiet` and `text-link` on
  `surface-default` (page) and `surface-raised` (surface), and `X-on-K` on `X-fill-K`
  for the five variants and the three emphases (quiet, normal, loud). `surface-lowered`
  is not paired because in dark it is a `color-mix()`, not a plain colour. The 15
  on/fill pairs weigh more in the mean than the 6 page-text pairs. If Web Awesome
  publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Wix Design System from `@wix/design-system@1.350.0` (published on the
  capture day), the main package, file `dist/statics/tokens-default.global.css`:
  the default public theme, one minified `:root, .wds-tokens{...}` rule of custom
  properties with `var()` references, parsed as text. The default theme has no
  dark version (the dark themes, `bm-dark` and `odeditor-dark`, belong to Wix
  products), so only light is measured and dark stays null, like CMS, Orbit and
  GCDS. The other themes (`studio`, `wixel`, `bm-*`, `odeditor*`) are not read.
  Wix publishes no pair table, so the pairs come from this reading, which is
  ours: `text-standard-primary` and `text-standard-secondary` on
  `fill-surface-default` (page) and `fill-surface-standard` (surface). The status
  text tokens (`text-primary`, `destructive`, `success`, `warning`, `urgent`), the
  `-light` text, disabled text and placeholder text are not paired: Wix uses the
  status colours for icons and fills, and on white several fall under 4.5. If Wix
  publishes a pair table, it replaces this reading (`declared_via: docs`).
- A1 reads Wonder Blocks from `@khanacademy/wonder-blocks-tokens@18.1.0` (newest
  stable on the capture day), file `dist/css/vars.css`. The listed main package,
  the button, carries no colours. This is not an exception of package: the list
  already covered the tokens package with the wildcard `@khanacademy/wonder-blocks-*`,
  and its exact name was added to `data/systems.json` only so the companion-package
  rule finds it. The file has one block per theme with plain custom properties,
  parsed as text: `default` is the light theme and `syl-dark` the dark one; the
  `thunderblocks` theme is not read. Wonder Blocks publishes no pair table, so the
  pairs come from this reading, which is ours: `core-foreground-neutral-strong`,
  `-neutral-default` and `-instructive-default` on `core-background-base-default`
  (page) and `-base-subtle` (surface). The `foreground-knockout` text on the filled
  backgrounds, and the critical, success, warning and disabled text, are not
  paired, so Wonder Blocks' text on filled buttons and banners is not measured.
  If Wonder Blocks publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 reads Zendesk Garden from `@zendeskgarden/react-theming@9.16.1` (newest
  stable on the capture day), the package that holds the colours (the listed main
  package, the button, carries none). This is not an exception of package: the
  list already covered it with the wildcard `@zendeskgarden/react-*`, and its exact
  name was added to `data/systems.json` only so the companion-package rule finds
  it. Two JavaScript files are read as text, never run: `dist/esm/elements/palette/index.js`
  (hex values by hue and shade) and `dist/esm/elements/theme/index.js` (the light
  and dark variables written as `neutralHue.900` or `palette.white`); `rgba()`
  values are left out. Garden publishes no pair table, so the pairs come from this
  reading, which is ours: `foreground.default` and `foreground.subtle` on
  `background.default` (page) and `background.raised` (surface); `foreground.onEmphasis`
  on the five emphasis fills; and `foreground.successEmphasis`, `warningEmphasis`
  and `dangerEmphasis` on the matching status background. The coloured text on the
  page (`foreground.primary`, `success`, `warning`, `danger`) and the disabled
  text are not paired, and the 8 emphasis pairs weigh more in the mean than the 4
  base-text pairs. If Garden publishes a pair table, it replaces this reading
  (`declared_via: docs`).
- A1 derived pairs use system-level tokens only. A token counts when, after the
  package's most common name prefix and an optional `color-`, it starts with a
  role: text (`text`, `fg`, `foreground`, `content`, `body-color`) against the
  page background (`bg`, `background`, `canvas`, `body`, bare or with `default`,
  `base`, `page`, `main`) and the default surface (`surface`, `container`,
  `panel`). Component tokens (for example `--ant-calendar-full-bg`) and brand
  fills called `primary` are left out. A system with no such pair is unread by
  this method, not zero. For each measured pair the file and line of both tokens
  are stored, never their values.
- Presence checks (A2, A4, D5, D6, E3 to E5) report what was found. "None
  found" is not proof of absence.
- Sub-scores read in the repository use the pinned commit, the head of the main
  branch on the capture day; sub-scores read in the package and on the site use
  the newest stable package. For most systems both describe the same release
  line. Bootstrap is the exception: its package is 5.3.9 and the head of `main`
  is already the 6.0 alpha, so its repository sub-scores describe the next major
  version.
- Coverage counts names. It does not measure the quality of a component.
- "Stable" in C is read in two places. In the pinned npm package
  (`C_stable_pkg`): a lifecycle word in the component's path (labs, beta,
  experimental, unstable, alpha, preview, deprecated, legacy), an export from an
  entry file only under a lifecycle prefix (for example `unstable_Popover`), or
  a `@deprecated` tag on the component's own declaration. Then on one component
  status or index page per documentation site (`C_stable_site`). A component no
  source marks is counted as stable; this is a lower bound for "not stable",
  because a label shown only on a component's own page is not read.
