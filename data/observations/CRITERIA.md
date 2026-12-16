# Reading criteria

How the rubric in `METHODOLOGY.md` is applied when an observation is written.
Both passes of the cross-verification use this file. It holds no results.
It narrows how the tables are read; it does not change any point value.

## General

- **Sources.** The pinned commit and pinned package in `data/capture/`, and the
  public documentation site on the day it is read.
- **Shipped source.** The main package, the other packages of the same system
  that it depends on, and the library source of the pinned repository. Tests,
  stories, demos, examples, build scripts and the documentation website are not
  shipped source.
- **None found.** A value of `none` or `false` is recorded only after the places
  listed below for that sub-score were searched; they are named as evidence.
  If a listed place cannot be opened, the sub-score is `not_measurable`.
  A value that is present and can be read on the site is still recorded.
  This also applies when the repository cannot be opened at all.
- **No bot checks** are completed or bypassed.

## Accessibility

- **A1.** Pairs as selected by the rules in `METHODOLOGY.md`, section 4.
  Values and pairs come from the packages of the snapshot (default light and
  dark theme), not from the head of a repository. Every declared pair counts.
  Text tokens meant for a fixed or inverted background (such as `inverse`,
  `light` or `dark`) are not paired with the page. An `on-X` token whose value
  is itself a background token is not a foreground.
- **A2.** `ci`: a workflow in the repository runs a step that executes a test
  that uses an accessibility tool (follow the workflow to the script, and the
  script to the test files it includes). `present`: the tool is declared or
  imported, but no workflow reaches it. Places: workflows, package scripts,
  test configuration, test files.
  A repository with no CI configuration at all: `not_measurable`.
- **A3.** Guidance is prose on the component's documentation page about
  keyboard interaction, ARIA or screen readers, specific to that component. A
  property table that happens to list `aria-*` props does not count. A sample
  component the system does not ship is left out of the share.
  A stand-in that does a different job is not the sample component.
  Read every tab of the page (overview, code, accessibility). Prose about
  focus management, or a label that screen readers require, counts. A sentence
  repeated unchanged across component pages (a note on the disabled state, or
  that the code adds accessibility attributes) does not. The sample component
  is the one with the matching name; navigation tabs are not Tabs.
  A component under another name (a floating notification, a notification
  provider, an alert in toast mode) is not Toast. A component outside the
  packages listed in `data/systems.json` is not shipped. A bare pointer to an
  outside pattern ("follows the W3C Accordion pattern") is not guidance.
- **A4.** Searched in shipped source. `forced_colors` is true with a
  `forced-colors` (or `-ms-high-contrast`) rule, or a documented
  high-contrast mode.

## Tokens

- **B1.** `dtcg`: token sources use `$value`. `structured`: JSON, YAML or typed
  objects are the source and a build step turns them into styles. `css`: CSS
  custom properties or Sass variables written by hand. `none`: no tokens.
  Typed objects that the styling engine turns into styles at run time are
  `structured`.
- **B2.** `primitive`: raw values named by scale or hue. `semantic`: names that
  state a purpose. `component`: named values for individual components that the
  system publishes as tokens or custom properties. Private variables inside one
  stylesheet do not make a layer.
  Public per-component settings (such as Sass `!default` variables) are
  component values.
  One public per-component custom property documented on the component's page
  is enough for the component layer.
- **B3.** Only what the system ships. `high_contrast`: a high-contrast theme or
  token set, or a documented high-contrast mode (a lone `forced-colors` rule
  counts in A4, not here). `density`: a density or size mode that changes
  tokens for the whole interface (a per-component `size` prop is not one).
  `brands`: two or more named brands or themes beyond light, dark, contrast and
  density. A way to author your own theme is not a shipped brand.
  Themes of the same system published as separate packages count.
  Successive versions of one visual language (a legacy and a refreshed theme)
  are not two themes. Colour variants a user can choose are.
- **B4.** A category is true only with named tokens or variables for it;
  literal values in styles do not count.
  Sass variables count.
  Layout widths and row or control heights are sizing. Variables declared on
  the root element of the shipped CSS count.
- **B5.** `generated`: one declared source from which style outputs are built.
  `code`: the values live in code with no generation step.
  Run-time theme objects are `code`.

## Components

- **C.** `components`: every component that is exported or offered by the main
  packages, has a documentation page, and is not deprecated, experimental, beta
  or labs. `experimental`: those with such a status. Sub-parts of a component,
  hooks, providers, utilities, icons and layout primitives with no page of their
  own are not components. `mapping`: each of the 60 patterns to at most one
  component and each component to at most one pattern; the name must be the
  pattern name or one of its aliases, and the component must do that job.
  The component name is the title of its documentation page or the main export
  that page documents; a sub-part does not lend its name. Chart packages and
  pages that are only demos are not components.
  The system's own prefix or name is ignored when matching; record the
  component under the unprefixed name or its main export, not a variant page
  title. Not exported, or outside the packages listed in `data/systems.json`,
  means not a component. Snippets that a command-line tool copies into the
  user's code do not count for a packaged library. One page for all layout
  primitives does not give each a page of its own. The Stepper pattern needs
  increment controls; the browser's own arrows on a number input are not the
  component's controls. A page the site files as a foundation or pattern, not a
  component, is not a component page. A toolbar for filters and bulk actions is
  not a Button group. A tag called Label is not the form Label.

## Health

- **D3.** `policy_stated`: a public document says how releases are versioned
  (what a major, minor or patch change means, or what counts as breaking). A
  commit convention or a pull request label is not a policy. Places: repository
  root and docs folder, and the releases or versioning pages of the site.
  A rule on when deprecated APIs are removed is not, by itself, a policy.
  A support policy that only says minor releases carry no breaking changes is
  not a versioning policy.
- **D4.** An entry for the captured version in a changelog file, in GitHub
  Releases or in the release notes of the site is `covers_latest`.
- **D5.** A guide in the repository or the documentation.
- **D6.** `records`: public ADRs, RFCs or a decision log that give the
  rationale. `roadmap`: a public roadmap or proposal process without recorded
  decisions. Places: repository folders, GitHub Discussions, the site's
  navigation and sitemap.
  Also read the contributing guide: a described way to propose changes is a
  proposal process. A discussion category or issue template with no described
  process is not.
  Decision records in an official repository of the system that the pinned
  repository links to count.

## Developer experience

- **E3.** `documented`: a documentation page or section about right-to-left
  support. `code`: logical properties or right-to-left styles in shipped
  source. Places: repository docs, site navigation, sitemap and search, shipped
  source.
  Decision records and other notes for contributors do not make `documented`.
  A setup step that only sets `dir` with the locale is not a section about
  right-to-left support.
- **E4.** `documented`: a documented mechanism that translates the built-in
  strings of several components at once (provider, message bundle, global
  configuration). `props`: strings can only be replaced component by component.
  `not_applicable`: components ship no text of their own.
  Strings the user must pass are not text of the component's own. One global
  configuration object keyed by component is `documented`.
- **E5.** `llms_txt`: the documentation site serves the file. `mcp`: a server
  published by the system. `skill`: an agent skill or instructions file meant
  for people who use the system; a file that guides work on the repository
  itself does not count. File names that carry the name of a model vendor are
  described, not quoted.
  Places: documentation site, packages and repository. Migration skills for
  users count wherever they are kept.