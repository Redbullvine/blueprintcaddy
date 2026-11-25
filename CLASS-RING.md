# Class ring designer

Local implementation in Blueprint Caddy 3D. No deployment is included. The existing geometry worker, Manifold solids, Three.js renderer, bundled outline font, STL encoder, project format and undo system are reused. No generation service or new runtime dependency was added.

Open `studio.html` through `Start-Studio.cmd` or `npm start`, then **Class ring designer**. Save the current workspace as `.bc3d` before changing copies or reloading. The designer adds a ring beside existing parts. Select one of its parts and reopen the designer to edit its recipe. Regeneration replaces that ring's manual mesh edits; Undo restores them.

The first template follows Danny's latest `Screenshot 2026-11-24 103334.png`: a rounded, tapered shank, raised rectangular faceted stone, 2019 beside both long edges, helmet, Sagittarius **centaur**, fluted accents and recessed interior inscription. Silver/green/gold in the picture are interpreted as the requested black/white/blue filament parts. The small artwork is simplified for FDM printing; one perspective picture does not establish exact jewelry dimensions.

The controls cover US sizes 5–15 in quarter steps, bore compensation, band width/wall, stone shape and dimensions, removable/integrated seat, year, optional school name, side motifs/initials, engraving, colors and finish. Templates can be saved, edited and duplicated locally. `.bc3d` preserves both the mesh and the recipe for a portable backup. Preview views include both sides, the stone and interior, with orbit, zoom and an inspection separation that never changes export coordinates.

**Aligned STL** is the in-app export path. The example also includes a native Bambu 3MF prepared and re-sliced with the installed Bambu Studio; dynamic browser 3MF generation is not exposed because the initial generic writer was not compatible with this Bambu version. The supplied 3MF retains three filaments and three print objects: the assembled AMS body, the loose stone and the loose seat. It contains no cached G-code.

Use `artifacts/class-ring/release/VERIFICATION.md` for measured dimensions, mesh checks, print groups, slicer evidence and limitations. The example package and its actual-mesh renders are in that directory.

Reproduce geometry and tests:

```powershell
npm test
node scripts/export-class-ring.mjs
node scripts/measure-class-ring.mjs
node scripts/render-class-ring.mjs
```

The Bambu verification helpers flatten the installed official profiles, convert the neutral geometry with Bambu's CLI, assign the native project's filament metadata, discard cached slices, and audit the newly generated toolpaths. `scripts/verify-class-ring-bambu.ps1` reproduces that check on Windows with Bambu Studio installed. It does not send a job to a printer. Review the resulting test profile for the actual printer, nozzle and filaments before printing.

Plastic prototype only. A 0.2 mm nozzle was used for the fine-detail slicing check. The stone/seat have 0.2 mm radial clearance and remain loose-fit removable parts; a daily-wear retention system has not been designed. Metal casting, material shrinkage, surface finishing, physical fit and strength have not been qualified. Browser interaction could not be exercised because the browser automation host was unavailable; module syntax, engine tests and export/slicer checks were completed.
