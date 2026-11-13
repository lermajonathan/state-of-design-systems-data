# Progreso

Última actualización: 12 nov 2026.

## Pieza 1: auditoría

| Bloque | Estado |
|---|---|
| 0. Verificar candidatos y registrar la rúbrica | Hecho. Commit inicial en `main` (`02508d6`); lista confirmada y ajustes de la rúbrica en la rama `audit/measurement` |
| 1. Scripts de captura y de puntaje, con pruebas (37) | Hecho. Commit y versión fijados para los 40 sistemas y Pance en `data/capture/` |
| 2. Observaciones por grupos (5 grupos de 8 sistemas, más Pance) | En curso |
| 3. Mediciones renderizadas (muestra de 9) | Pendiente |
| 4. Verificación cruzada (10 sistemas) | Pendiente |
| 5. Consolidar datos, `SOURCES.md` y comando único | Pendiente |
| 6. Ensayo en Garden | Pendiente |

## Qué sigue

Cerrar el bloque 2 y revisar los avisos de `npm run build`. Después, mediciones renderizadas y verificación cruzada.

## Cómo reproducir

- `npm test` corre las pruebas.
- `npm run build` recalcula puntajes y tablas en `data/results/` a partir de `data/capture/` y `data/observations/`, sin red.
- `npm run capture -- --refresh` vuelve a leer el registro de npm (cambia las versiones fijadas).
