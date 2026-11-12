# Decisiones

Decisiones tomadas durante el trabajo, con una línea de motivo. Las marcadas
**(por confirmar)** esperan a Jonathan.

| N.º | Fecha | Decisión | Motivo |
|---|---|---|---|
| 1 | 2026-11-12 | La lista de referencia de componentes son los 60 patrones de The Component Gallery, con sus alias. | Tiene justo 60 patrones, es pública y neutral; Open UI no ofrece una lista cerrada equivalente. |
| 2 | 2026-11-12 | Se añade el alias «Horizontal rule» a Separator. | La fuente lo trae con una errata («Horizonal rule»). |
| 3 | 2026-11-12 | Polaris queda fuera. | El repo público de React está archivado, `@shopify/polaris` no publica desde marzo de 2025 y los nuevos componentes web solo se sirven por CDN, sin repo ni paquete. |
| 4 | 2026-11-12 | Geist queda fuera. | Los paquetes de componentes que nombra su documentación no están en el registro público de npm. |
| 5 | 2026-11-12 | El sistema australiano se sustituye por el Agriculture Design System (AgDS). | El Australian Government Design System se cerró en 2021; AgDS es el sistema federal activo que lo continúa. |
| 6 | 2026-11-12 | GOV.CO queda fuera **(por confirmar)**. | No se encontró repo público; el paquete de npm es de 2020 y el último Kit UI hallado es de agosto de 2025. El CDN no se pudo abrir desde el entorno. |
| 7 | 2026-11-12 | React Aria, Base UI, Ark UI y Lion quedan fuera **(por confirmar)**. | Son librerías sin estilos: no tienen tokens ni tema, así que no cumplen el criterio 4 y no se les puede medir contraste. |
| 8 | 2026-11-12 | Vuetify entra como sustituto para llegar a 40 **(por confirmar)**. | Tras las exclusiones quedan 39; es la librería de Vue más usada, tiene tema inspeccionable y añade un ecosistema que no es React. |
| 9 | 2026-11-12 | Nord pasa del grupo de librerías al de empresas **(por confirmar)**. | Lo mantiene Nordhealth con licencia propia. |
| 10 | 2026-11-12 | NL Design System se mide sobre la librería de Utrecht. | Es un sistema federado; el repo `candidate` tiene 22 paquetes y el de Utrecht es la implementación más completa. |
| 11 | 2026-11-12 | Material 3 se mide sobre `@material/web`. | Es la implementación web oficial; su README declara modo mantenimiento y eso se reporta como dato. |
| 12 | 2026-11-12 | Reparto final 23 empresas, 6 gobiernos y 11 librerías. | La meta de 17/6/17 no es alcanzable con los candidatos que cumplen los criterios. |
| 13 | 2026-11-12 | El tamaño del paquete se reporta pero no puntúa. | Depende de cuántos componentes trae el paquete; un umbral sería arbitrario. |
| 14 | 2026-11-12 | `METHODOLOGY.md` va en inglés; `PROGRESS.md` y `DECISIONES.md` en español. | El repo será público junto al ensayo en inglés; los registros son de trabajo. |
| 15 | 2026-11-12 | Los commits de este repo van sin firma criptográfica. | El entorno traía activada una firma con una llave ajena a Jonathan. |
