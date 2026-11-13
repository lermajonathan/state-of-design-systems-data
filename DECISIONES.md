# Decisiones

Decisiones tomadas durante el trabajo, con una línea de motivo. 

| N.º | Fecha | Decisión | Motivo |
|---|---|---|---|
| 1 | 2026-11-12 | La lista de referencia de componentes son los 60 patrones de The Component Gallery, con sus alias. | Tiene justo 60 patrones, es pública y neutral; Open UI no ofrece una lista cerrada equivalente. |
| 2 | 2026-11-12 | Se añade el alias «Horizontal rule» a Separator. | La fuente lo trae con una errata («Horizonal rule»). |
| 3 | 2026-11-12 | Polaris queda fuera. | El repo público de React está archivado, `@shopify/polaris` no publica desde marzo de 2025 y los nuevos componentes web solo se sirven por CDN, sin repo ni paquete. |
| 4 | 2026-11-12 | Geist queda fuera. | Los paquetes de componentes que nombra su documentación no están en el registro público de npm. |
| 5 | 2026-11-12 | El sistema australiano se sustituye por el Agriculture Design System (AgDS). | El Australian Government Design System se cerró en 2021; AgDS es el sistema federal activo que lo continúa. |
| 6 | 2026-11-12 | GOV.CO queda fuera. Confirmado por Jonathan. | No se encontró repo público; el paquete de npm es de 2020 y el último Kit UI hallado es de agosto de 2025. El CDN no se pudo abrir desde el entorno. |
| 7 | 2026-11-12 | React Aria, Base UI, Ark UI y Lion quedan fuera. Confirmado por Jonathan. | Son librerías sin estilos: no tienen tokens ni tema, así que no cumplen el criterio 4 y no se les puede medir contraste. |
| 8 | 2026-11-12 | El sistema número 40 es el DSFR de Francia, en el grupo de gobiernos. Reemplaza la propuesta inicial (Vuetify). Decidido por Jonathan. | Tras las exclusiones quedaban 39. Su README limita el uso a sitios del Estado francés: eso se anota en el ensayo y se mide igual que el resto. |
| 9 | 2026-11-12 | Nord pasa del grupo de librerías al de empresas. Confirmado por Jonathan. | Lo mantiene Nordhealth con licencia propia. |
| 10 | 2026-11-12 | NL Design System se mide sobre la librería de Utrecht. | Es un sistema federado; el repo `candidate` tiene 22 paquetes y el de Utrecht es la implementación más completa. |
| 11 | 2026-11-12 | Material 3 se mide sobre `@material/web`. | Es la implementación web oficial; su README declara modo mantenimiento y eso se reporta como dato. |
| 12 | 2026-11-12 | Reparto final: 23 empresas, 7 gobiernos y 10 librerías. Reemplaza el 23/6/11 propuesto. | La meta de 17/6/17 no es alcanzable con los candidatos que cumplen los criterios. |
| 13 | 2026-11-12 | El tamaño del paquete se reporta pero no puntúa. | Depende de cuántos componentes trae el paquete; un umbral sería arbitrario. |
| 14 | 2026-11-12 | `METHODOLOGY.md` va en inglés; `PROGRESS.md` y `DECISIONES.md` en español. | El repo será público junto al ensayo en inglés; los registros son de trabajo. |
| 15 | 2026-11-12 | Los commits de este repo van sin firma criptográfica. | El entorno traía activada una firma con una llave ajena a Jonathan. |
| 16 | 2026-11-12 | El primer commit se subió directo a `main`; el resto del trabajo va en la rama `audit/measurement`. Decidido por Jonathan. | El repo estaba vacío y no admitía PR. |
| 17 | 2026-11-12 | Pajamas y Atlassian se miden desde npm y su documentación. | GitLab.com y Bitbucket no son alcanzables desde el entorno. |
| 18 | 2026-11-12 | D2 pasa a llamarse «Release cadence» (cadencia de releases). Pedido por Jonathan, antes de medir. | Cuenta cada cuánto se publica, no la salud del proyecto. La escala de puntos no cambia. |
| 19 | 2026-11-12 | En Limits se declara que los pares de A1 salen de dos reglas distintas (declarados o derivados) y se guarda cuál se usó en cada sistema (`pair_rule`). Pedido por Jonathan, antes de medir. | Las dos reglas no son estrictamente comparables y el lector debe poder verlo. |
| 20 | 2026-11-12 | Se añade a `METHODOLOGY.md` la sección «How the rules are applied», antes de registrar ninguna observación y en el mismo commit que la captura del registro de npm. No cambia ningún puntaje. | Deja por escrito cómo se leen las tablas: paquete principal, nivel de los pares de A1, mapeo de C, dominio público en D1 y lectura del tarball en E1 y E2. |
| 21 | 2026-11-12 | De cada par de contraste se guardan los nombres de los tokens, la razón WCAG y el Lc de APCA, pero no los valores de color. | La regla del brief es no copiar tokens de los sistemas auditados; los valores se pueden leer en el paquete o commit fijado. |
| 22 | 2026-11-12 | Una dedicación al dominio público (CC0) puntúa en D1 igual que una licencia aprobada por OSI. | Es más permisiva que una licencia abierta; tratarla como «propia» penalizaría a USWDS y CMS sin razón. |
| 23 | 2026-11-12 | En Wonder Blocks y Zendesk Garden el paquete principal es el del botón. | Publican un paquete por componente y hace falta uno para medir cadencia, ESM y tipos. |
| 24 | 2026-11-12 | Orbit se fija en la 27.7.0 y no en la `27.7.1-alpha.0` que npm marca como `latest`. | La rúbrica mide la última versión estable. |
| 25 | 2026-11-13 | Los resultados de los detectores automáticos se guardan como borradores en `data/drafts/` y no puntúan hasta que un revisor los confirma en `data/observations/`. | A2 solo ve la CI que menciona la herramienta directamente y A4 mira solo el paquete principal; ambos pueden subestimar. Cada borrador lleva un campo `review` con el motivo. |
| 26 | 2026-11-13 | A2 se infiere como «ci» cuando un workflow corre pruebas y algún archivo de pruebas importa la herramienta; el borrador lo marca `via: test-files` y un revisor lo confirma. Corregido un fallo del lector de borradores que no leía los `.yml`, por lo que ningún workflow se había revisado en los borradores del 13 nov. | Sin esa corrección todos salían «present». La inferencia puede equivocarse con runners propios o archivos que no se ejecutan en ese workflow. |
| 27 | 2026-11-13 | D4 se revisa también en GitHub Releases para los 18 sistemas cuyo changelog no cubría la última versión; el resultado se guarda en `D4.releases` de cada borrador (`exact`, `recent_not_exact` o `stale`) y no puntúa hasta que un revisor lo confirme. | La rúbrica acepta changelog o Releases. Se leyó la API pública de GitHub desde el navegador integrado (solo lectura), porque el entorno solo permite `gh` en repos adjuntos. |
| 28 | 2026-11-13 | Los 13 A2 en «present» se leyeron a mano (workflows y scripts del commit fijado). Se propone «ci» para USWDS y GOV.UK; los otros 11 quedan en «present». La propuesta va en `A2.hand_check` de cada borrador, con `confirmed: false`. | Solo USWDS (`test:ci` → `test:a11y`) y GOV.UK (job `test-accessibility`) ejecutan una comprobación de accesibilidad en CI de forma visible. En los demás la herramienta está declarada pero ningún paso la nombra; Web Awesome y CMS necesitan una lectura más profunda. |
