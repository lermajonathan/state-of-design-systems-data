# Observations

One file per system: `<id>.json`. An observation is something a reviewer read
in the pinned package, the pinned commit or the public documentation. Facts
that come from the npm registry live in `data/capture/` instead.

Every entry has a `status`:

- `measured`: needs `evidence`, a list of `{ "url": "...", "note": "..." }`.
- `not_measurable` or `not_applicable`: needs a `reason`.

"None found" is a measured value (`"level": "none"` or `false`), with the place
that was searched as evidence. `not_measurable` is for when the place to look
is not public.

```jsonc
{
  "id": "example",
  "reviewed": "2026-11-12",
  "A1": { "status": "measured", "pair_rule": "declared",          // or "derived"
          "light": [ { "fg": "text.primary", "bg": "surface.default", "kind": "text", "ratio": 12.6, "apca": 98.1 } ],
          "dark":  [ /* same shape */ ],                           // null when there is no dark mode
          "evidence": [ { "url": "...", "note": "file the tokens were read from" } ] },
  "A2": { "status": "measured", "level": "ci", "tool": "jest-axe", "evidence": [] },        // ci | present | none
  "A3": { "status": "measured", "components": {
            "Button": { "shipped": true, "guidance": true, "url": "..." },
            "Toast":  { "shipped": false } /* all ten sample components */ }, "evidence": [] },
  "A4": { "status": "measured", "reduced_motion": true, "color_scheme": true, "forced_colors": false, "evidence": [] },
  "B1": { "status": "measured", "level": "structured", "evidence": [] },                     // dtcg | structured | css | none
  "B2": { "status": "measured", "primitive": true, "semantic": true, "component": false, "evidence": [] },
  "B3": { "status": "measured", "light_dark": true, "high_contrast": false, "density": false, "brands": false, "evidence": [] },
  "B4": { "status": "measured", "categories": { "colour": true, "typography": true, "spacing": true, "sizing": false,
            "radius": true, "border_width": false, "shadow": true, "motion": false, "z_index": false, "breakpoints": false }, "evidence": [] },
  "B5": { "status": "measured", "level": "generated", "evidence": [] },                      // generated | code
  "C":  { "status": "measured",
          "components": ["Button", "Dialog"],          // every stable, documented component
          "experimental": ["Chat"],                    // beta, labs, preview; not scored
          "mapping": { "Button": "Button", "Modal": "Dialog", "Carousel": null /* all 60 patterns */ },
          "evidence": [] },
  "D1": { "status": "measured", "licence_class": "open", "evidence": [] },                   // only when the capture says "review"
  "D3": { "status": "measured", "policy_stated": true, "evidence": [] },
  "D4": { "status": "measured", "level": "covers_latest", "evidence": [] },                  // covers_latest | exists | none
  "D5": { "status": "measured", "present": true, "evidence": [] },
  "D6": { "status": "measured", "level": "records", "evidence": [] },                        // records | roadmap | none
  "E1": { "status": "measured", "esm": true, "evidence": [] },                               // only to correct the capture
  "E2": { "status": "measured", "types": "bundled", "evidence": [] },                        // only to correct the capture
  "E3": { "status": "measured", "level": "documented", "evidence": [] },                     // documented | code | none
  "E4": { "status": "measured", "level": "documented", "evidence": [] },                     // documented | props | none
  "E5": { "status": "measured", "llms_txt": false, "mcp": true, "skill": false, "evidence": [] },
  "notes": "Anything a reader needs to interpret this record."
}
```

Check a record with `node scripts/build.mjs --check <id>`.
