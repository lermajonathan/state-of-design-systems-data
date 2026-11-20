# Progreso

Última actualización: 13 nov 2026 (tarde).

## Pieza 1: auditoría

| Bloque | Estado |
|---|---|
| 0. Verificar candidatos y registrar la rúbrica | Hecho. Commit inicial en `main` (`02508d6`); lista confirmada y ajustes de la rúbrica en la rama `audit/measurement` |
| 1. Scripts de captura y de puntaje, con pruebas (37) | Hecho. Commit y versión fijados para los 40 sistemas y Pance en `data/capture/` |
| 2a. Detectores automáticos (A2, A4, D5, D6) y borradores en `data/drafts/` | Hecho el 13 nov (46 pruebas). Son borradores: no entran al puntaje hasta que un revisor los confirme en `data/observations/` |
| 2b-i. A2 revisado con workflows y archivos de pruebas | Borradores: 18 «ci» (inferidos), 13 «present», 6 «none». Los 13 «present» se leyeron a mano el 13 nov: se propone «ci» para USWDS y GOV.UK y «present» para los otros 11 (`A2.hand_check`, sin confirmar). Falta confirmar uno por uno y revisar los 18 «ci» inferidos |
| 2b-ii. D4 (changelog) desde los archivos del repo y GitHub Releases | Borradores: 19 «covers_latest» por archivo. De los 18 restantes, 13 tienen un release que nombra la versión fijada (`exact`), Fluent 2 y Spectrum solo un release cercano (`recent_not_exact`: 9.75.0 y s2 1.8.0) y PrimeReact, Lightning y Base Web dejaron de usar Releases (`stale`). Falta que un revisor confirme el nivel de cada uno |
| 2b-iii. D3 (política de versionado) | Los 41 paquetes tienen semver válido (15 o 10). Se buscó en README, guías y en todos los archivos `.md`/`.mdx` de los 35 repos (lista de rutas del commit fijado). 12 con política declarada en el repo, como borrador sin confirmar: Bootstrap, EUI, Zendesk Garden, Cloudscape, GOV.UK, Backpack, Base Web, Carbon, MUI, NLDS, Primer, Spectrum. Sin documento de versionado a la vista (23 repos, más Atlassian, Pajamas, Wix y Nord, sin repo público): la política, si existe, está en el sitio de documentación, que el entorno no abre sin aprobar cada dominio |
| 2b-iv. E5 (preparación para IA) | Borradores con los archivos hallados en 22 repos (`llms.txt`, MCP, `SKILL.md`/`AGENTS.md`). No se leyó a quién se dirige cada archivo ni si el `llms.txt` se sirve en el sitio; sin veredicto (decisión 30) |
| 2b-v. E3, B1 y B5 desde los repos | E3: 9 sistemas con una página de RTL documentada (Ant Design, Base Web, Bootstrap, Chakra, Fluent 2, Mantine, MUI, Orbit, shadcn). B1: 4 con archivos de tokens que usan `$value`/`$type` (Backpack, Blueprint, Carbon, CMS). B5: 4 con configuración de Style Dictionary en el repo (Backpack, Blueprint, Carbon, NLDS). Todo borrador sin confirmar; el resto de B1, B5 y E3 (lógicas CSS en los estilos publicados) sin leer |
| 2b-vi. E4 desde los repos | 7 sistemas con una página de localización documentada (Ant Design, Base Web, Chakra, EUI, MUI, React Spectrum/React Aria, Clarity). Borrador sin confirmar; falta saber si cada una documenta cómo traducir los textos que trae el componente (nivel «documented») o solo cambiar propiedades sueltas («props») |
| 2b-vii. B2 a B4 y E3 desde el paquete publicado | Nuevos detectores con 9 pruebas escritas primero (66 en total): nombres de propiedades CSS personalizadas (categorías, capas), modos (oscuro, contraste alto, densidad) y propiedades lógicas. `node scripts/observe.mjs --part styles` los corre sobre los 41 paquetes y guarda `tokens` y `E3_styles` en cada borrador (solo nombres y conteos, nunca valores). 15 sistemas salen con menos de 50 propiedades (tokens en objetos de JavaScript u otro paquete): para ellos B2 a B4 son un mínimo y llevan aviso en `review`. «Marcas» (B3) no se detecta |
| 2b-viii. C (cobertura de componentes) por nombres en el paquete publicado | Nueva función `candidateMapping` con 4 pruebas escritas primero (70 en total) y `node scripts/observe.mjs --part components`. Guarda `C_names` en cada borrador: patrón → componente y ruta, con cuántos patrones de los 60 se cubren. Solo por nombre: no comprueba que el componente sea estable ni documentado, y los nombres con prefijo (`usa-`, `bpk-component-`) o los componentes en otros paquetes quedan fuera, así que es un mínimo. Alias engañosos (Banner de USWDS no es Alert) los corrige el revisor |
| 2b-ix. A3 desde los repos | `node scripts/observe.mjs --part docs` (36 pruebas en total): por sistema, cuántos de los 10 componentes tienen página de documentación en el repo y cuántos traen guía de accesibilidad. Mínimo: el resto está sin leer (docs en el sitio o en otro repo). Borrador sin confirmar |
| 2b-x. E4 desde los repos | `node scripts/observe.mjs --part strings`: páginas de localización y paquetes de idioma; 12 borradores con página, el resto sin leer. | hecho (borrador) |
| 2b-xi. A1 desde el CSS publicado | `node scripts/observe.mjs --part contrast` (98 pruebas): pares derivados de nivel de sistema (decisión 43), texto contra fondo de página y superficie, con archivo y línea de cada token. 6 sistemas medibles (Ant Design, Backpack, Bootstrap, Gestalt, Mantine, Pance); el resto sin leer por este método. Pares declarados por el sistema, pendientes. | hecho (borrador, cota) |
| 2b-xii. E5, `llms.txt` servido por el sitio | `E5_site` en 7 borradores: `seen` en shadcn, Chakra, Ant Design, HeroUI y Bootstrap (v6.0); `package_only` Web Awesome; `none_at_root` Blueprint (404). Los otros 15 repos con archivos de agente no traen `llms.txt` en el repo y no se buscaron en sus sitios. Decisiones 42 y 44. | hecho (borrador) |
| 2b-xiii. B1 y B5 desde los repos | `node scripts/observe.mjs --part tokensrc` (102 pruebas): archivos de tokens con `$value`/`value` y herramientas de build en `package.json` o configuración. Nuevos borradores en 6 sistemas, además de los 4 a mano. El resto sin leer. Decisión 45. | hecho (borrador) |
| 2b-xiv. C documentado desde los repos | `node scripts/observe.mjs --part cdocs` (107 pruebas): `C_docs` por sistema con la página de cada componente cubierto y palabras de ciclo de vida en la ruta. 37 sistemas con repo; 7 hallazgos de ciclo de vida. Sin página = sin leer. Decisión 46. | hecho (borrador) |
| 2b-xv. B3 marcas desde nombres | `node scripts/observe.mjs --part brands` (114 pruebas): candidatos en 6 sistemas; el resto sin leer. Decisión 47. | hecho (borrador) |
| 2b. Observaciones que exigen leer webs y repos (A1, A3, B1 a B5, C, D3, D4, E3 a E5) y revisión de los borradores | Pendiente |
| 3. Mediciones renderizadas (muestra de 9) | Pendiente |
| 4. Verificación cruzada (10 sistemas) | Pendiente |
| 5. Consolidar datos, `SOURCES.md` y comando único | Pendiente |
| 6. Ensayo en Garden | Pendiente |

## Qué sigue

Bloque 2b: revisar los borradores (campo `review` de cada uno) y escribir las observaciones. Atlassian, Pajamas, Wix y Nord no tienen repo público: se miden solo con npm y documentación. Después, mediciones renderizadas y verificación cruzada.

## Cómo reproducir

- D3 de 5 sistemas más desde su documentación (Ant Design, PatternFly, Gestalt, Mantine, USWDS, Web Awesome, Atlassian, GC Design System, AgDS, Nord; borrador sin confirmar); el resto se miró sin política enunciada o sin página hallada (decisiones 36 a 38). D3 queda cerrado: lo no registrado se declara «sin leer» en la metodología y los sistemas sin repo público.
- `npm test` corre las pruebas.
- `node scripts/observe.mjs --part tarball|repo|flags` regenera los borradores.
- `npm run build` recalcula puntajes y tablas en `data/results/` a partir de `data/capture/` y `data/observations/`, sin red.
- `npm run capture -- --refresh` vuelve a leer el registro de npm (cambia las versiones fijadas).

- 2026-11-13 (noche): D6 a mano en GitHub (22 repos): propuesta `records` para Ant Design, CMS y EUI, `roadmap` para USWDS; el resto sin leer. Falta D6 en sitios de documentación y en los 4 sistemas sin repo. Decisión n.º 48.
- 2026-11-13 (noche): D6 en sitios de documentación (25 de 26): propuesta roadmap para GOV.UK, USWDS, GCDS, DSFR y NLDS; HeroUI y Nord por abrir. Decisión n.º 49.
- 2026-11-13: D6, páginas de HeroUI (404), DSFR (bloqueada por bot check) y Nord (proceso de backlog) abiertas; DSFR sin propuesta. Decisión n.º 50.
- 2026-11-17: A1, pares declarados por nombre y paquetes de tokens aparte (`--part contrast`, 122 pruebas). Medibles 10 (Ant Design, Backpack, Bootstrap, Gestalt, Mantine, NLDS, Nord, Paste, PatternFly, más Pance aparte); declarados en NLDS, PatternFly y Pance. Falta leer a mano las tablas de pares de los demás (Primer, Carbon, Material 3, Spectrum, Fluent 2, GOV.UK, USWDS...). Decisiones n.º 51 y 52.
- 2026-11-17: decididos el híbrido de pares declarados (nombre por defecto, tabla cuando exista; `declared_via`) y que todos los estados cuentan, por par. METHODOLOGY (Limits) actualizada. 124 pruebas. Decisiones n.º 53 y 54.
- 2026-11-17: A1, lector corregido (temas por defecto, modo por ruta, `@layer`, `light-dark()`, camelCase). 12 medibles: Ant Design, Backpack, Bootstrap, Gestalt, Lightning, Mantine, Material 3, Nord, Paste, PatternFly, Primer y Pance (aparte); NLDS vuelve a «sin leer». 138 pruebas. Decisión n.º 55.
- 2026-11-17: A1, Carbon medible desde `@carbon/themes` (lector de constantes JavaScript, regla por nombre propia; 144 pruebas). Hallazgo: `@fluentui/tokens` no tiene versión estable (solo alpha y nightly) y `@fluentui/react-theme` solo lo reexporta; Fluent 2 espera decisión. Decisión n.º 57.
- 2026-11-20: A1, Fluent 2 medible desde `@fluentui/tokens@1.0.0-alpha.24` (excepción de versión; lector de paletas y alias como texto; 149 pruebas). 14 medibles: los 12 anteriores más Carbon y Fluent 2. Siguen sin leer Atlassian, GOV.UK, USWDS y Spectrum. Decisión n.º 58.
- 2026-11-20: A1, Atlassian medible desde `@atlaskit/tokens@20.11.0` (arreglo JSON de `tokens-raw` leído como dato; regla por nombre propia; 156 pruebas). 15 medibles: los 14 anteriores más Atlassian. Siguen sin leer GOV.UK, USWDS, Spectrum, NLDS y el resto. Decisión n.º 59.
- 2026-11-20: A1, GOV.UK y USWDS medibles desde el SCSS de sus propios paquetes (parser de mapas SCSS como texto, sin compilar Sass; 166 pruebas). 17 medibles: los 15 anteriores más GOV.UK y USWDS. Siguen sin leer Spectrum, NLDS y el resto. Decisiones n.º 60 y 61.
- 2026-11-20: A1, Spectrum medible desde `@adobe/spectrum-tokens@15.7.0` (JSON como dato; paquete añadido a la lista solo para A1; 173 pruebas). 18 medibles: los 17 anteriores más Spectrum. Siguen sin leer NLDS y el resto. Decisión n.º 62.
- 2026-11-20: A1, NLDS medible desde `@utrecht/design-tokens@8.1.0` (CSS claro y oscuro como texto; regla de nivel de sistema elegida por Jonathan; 178 pruebas). 19 medibles: los 18 anteriores más NLDS. Siguen sin leer 22 (agds, base-web, blueprint, chakra, clarity, cloudscape, cms, dsfr, eui, gcds, heroui, mui, orbit, pajamas, primereact, radix-themes, salt, shadcn, webawesome, wix, wonder-blocks, zendesk-garden). Decisión n.º 63.
- 2026-11-20: A1, AgDS medible desde `src/core/goldTheme.ts` de `@ag.ds-next/react@1.36.0` (objeto TypeScript leído como texto; regla de nivel de sistema elegida por Jonathan; 182 pruebas). 20 medibles: los 19 anteriores más AgDS. Siguen sin leer 21 (base-web, blueprint, chakra, clarity, cloudscape, cms, dsfr, eui, gcds, heroui, mui, orbit, pajamas, primereact, radix-themes, salt, shadcn, webawesome, wix, wonder-blocks, zendesk-garden). Decisión n.º 64.
