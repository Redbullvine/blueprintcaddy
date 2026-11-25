# Blueprint Caddy 3D Studio

This is a separate local project based on the existing Blueprint Caddy app. Open `studio.html` through the included local server to draw, dimension, build and sculpt real 3D meshes. The original pallet planner, product templates, sketch processing and DXF blueprint pages remain in `index.html`, with an added **Open 3D Studio** link.

## Start locally

Double-click `Start-Studio.cmd`, then open **http://127.0.0.1:5187/studio.html**. Keep the server window open. Alternatively, run `npm start` from this folder. Node.js is required; the dependencies used by the browser are already in `vendor/`, so the editor needs no package download or internet connection at runtime. Opening the HTML directly as a `file:` URL will not load the worker correctly.

The server binds only to `127.0.0.1`. No public hosting, API account, paid generation service, billing or printer connection is configured. To choose a different port, set `BLUEPRINT_PORT` before starting.

## Make something

**Aero Mini:** choose **Aero Mini boat** under Build. This adds an original
14-inch RC hull prototype based on Danny's Aero-2 concept artwork, with separate
hull sections, decks, seats and fittings. The saved project retains its dimensions
for rebuilding; hardware envelopes remain at their actual millimeter sizes.
See `AERO-MINI.md` for the provisional dimensions, exports and remaining fit work.
The new controls have code and geometry checks; interactive browser verification
was blocked by a local preview connection timeout in this session.

**Lettering:** choose **Lettering & fonts** under Build for eight local font styles,
an outline preview, exact capital height and thickness, spacing and multiline text.
Add real 3D lettering, edit its words later, or use it with Join and Cut for raised
and recessed labels. See `LETTERING.md` and `examples/lettered-label.bc3d`.
Each visible grid square is 10 × 10 mm; numeric dimensions use millimeters.

**Start from a template:** choose **Browse templates** at the top of Build. The 35 starters include the original 14 figures, animals and objects, 20 workshop tools, and the new **Cheeky alien** fixed-pose character. Choose the displayed overall height, length or width and add it beside your existing work. Keep named parts separate for editing, or enable **Fuse overlapping parts**. One Undo removes the entire addition. See `TEMPLATES.md` for the full list and `TOOLS.md` for tool dimensions and use limits.

**Alien starter:** search for **alien** in the gallery. Its head, eyes, limbs and posed hand remain editable; the export fuses their overlaps into one connected figure on a base. The supplied `examples/cheeky-alien.bc3d` and `.stl` are 120 mm tall. This is a cartoon modeling starter, not a detailed finished sculpture. STL contains no colors. Review fingers, overhangs and supports in the slicer before printing; no job has been sent.

1. **Build:** choose from 30 shapes in the grouped Shape menu. Enter outer X/Y/Z dimensions in millimeters, or click **Use starter size** for the selected shape's suggested dimensions. Some shapes expose extra settings such as wall thickness, opening size, star points or tooth count. Add the solid. Change exact dimensions, position and rotation in Part properties, or use the Move / Rotate / Scale handles. See `SHAPES.md` for the full library.
2. **Cut a hole:** add a cylinder that passes completely through the base. Click the base first, then Shift-click the cutter, or use the part-list checkboxes in that order. Choose **Cut second from first**. **Join selected** fuses overlapping parts. **Keep intersection** retains shared material. Undo restores the separate inputs.
3. **Sketch:** upload a PNG, JPEG or WebP reference, or use the included practice drawing. Choose Top, Front or Right. Enter a known measurement and pick its endpoints to calibrate. Adjust opacity. Unlock the image to edit its U/V offsets. Trace a polygon, rectangle or circle; close the outline, enter depth and extrude. **Move existing points** supports dragging points and typing exact U/V coordinates. The source outline remains editable for later extrusions; changing it does not retroactively rebuild an existing solid.
4. **Sculpt:** select a part or add the full 3D figure blockout. Left-drag with Pull, Push, Grab or Smooth. Right-drag to orbit to the back and sides, middle-drag to pan, and scroll to zoom. Hold Shift while brushing to smooth temporarily. Touch uses one finger to sculpt and two fingers to rotate/zoom. Subdivide with a smaller edge length before finer work. Physical touch-device behavior still needs a hardware check.
5. **Save project:** download a `.bc3d` file with meshes, transforms, names, colors, reference image and current outline. **Open project** restores that data. Browser recovery is automatic through IndexedDB; it is local to that browser and origin, and is not a portable backup. Undo/redo history is session-only and bounded by memory.
6. **Check & export STL:** choose a component, enter your actual printer volume, run checks, read the report and download. The export puts the part's lowest Z at zero. All-parts export fuses overlaps; Aero Mini requires individual component export to preserve removable pieces, and hardware references cannot be exported. Import the STL as millimeters into Bambu Studio and inspect the slice. No print job is sent.

Keyboard: Q select, W move, E rotate, R scale, F fit, Delete selected parts, Ctrl+Z undo, Ctrl+Shift+Z or Ctrl+Y redo. Escape cancels an in-progress reference calibration or two-click drawing action.

## What this version does and does not do

- Real closed solid geometry and real mesh vertex deformation, with an orbitable 3D view. The figure starter is a rough volumetric body blockout; it is not a finished character.
- Rounded boxes have a specified radius on all edges. There is no arbitrary edge-selection fillet, CAD constraint solver, NURBS surface editor or parametric feature tree.
- Shape parameters create the initial mesh. After adding a part, the property dimensions scale that mesh; they do not independently rebuild its walls or tooth count. Keep a saved copy before major changes. The gear blank is decorative straight-tooth geometry, not an involute gear design. Bowl/arch wall settings specify offsets on the profile axes; curved wall thickness can vary.
- Sculpting uses a fixed triangle mesh plus subdivision. There is no voxel remeshing, dynamic topology, rigging, texture painting or automated anatomy generation. Strong strokes may create self-intersections.
- Sketch images are references. One picture does not establish the hidden sides of an object. You create those surfaces through modeling and sculpting.
- Checks cover finite coordinates, mesh edge closure/orientation, degenerate triangles, signed volume, disconnected shells and axis-aligned build-volume fit. They do not certify wall thickness, all self-intersections, overhangs, supports, stability, nozzle suitability or manufacturing tolerances.
- Editing limits: 48 parts, 90,000 vertices / 180,000 triangles per mesh, 400,000 triangles per project, 35 MB project loading, 12 MB source images resized to a maximum 2,048-pixel edge. Subdivision also has an advance memory estimate and a worker timeout.

## Project and ownership boundary

The source app was copied from `C:\Users\redbu\Projects\blueprintcaddy\blueprint-app` at commit `e181af7`, including its uncommitted `app.js`, `index.html` and `styles.css` edits. Its `.git` and `.netlify` settings were excluded. A managed-worktree request timed out; the result is a standalone copy. A hash comparison confirmed all 13 original source files were unchanged after implementation.

Blueprint Caddy's editor, brush logic, project format, validation, STL encoding and service adapter in this project are new application code. **Three.js 0.187.0 and Manifold 3.5.5 are third-party dependencies**, not internally invented engines. Their original license texts are included in `vendor/`. See `THIRD-PARTY-NOTICES.txt` and `API-DESIGN.md` for attribution and the path to a self-operated API and future proprietary generation.

The eight lettering styles are renamed outline derivatives of third-party OFL
fonts, bundled locally with their unmodified originals and license notices.
See `vendor/fonts/NOTICES.md`; Blueprint Caddy does not claim those type designs
as internally invented. The text layout and modeling adapter are local app code.

## Development and examples

`npm test` runs the geometry suite with Node's test runner. `npm run vendor` refreshes local browser libraries from the pinned lockfile installation. `node scripts/make-examples.mjs` recreates the original reference fixture and validated rounded coupon example. Run `npm ci --ignore-scripts` only when developer dependencies need to be restored.

`npm run previews` regenerates the template gallery's original SVG thumbnails from the same geometry recipes used by the editor. No downloaded model collection or generation API is involved.

`examples/rounded-coupon.bc3d` is an editable project, and `examples/rounded-coupon.stl` is its verified binary STL: 60 × 40 × 12 mm with a 12 mm through hole, 704 triangles, one closed shell. These are software validation examples, not physically tested prints.

See `VALIDATION.md` for actual checks and verification limits.
