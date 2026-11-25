# Local validation record

Validated on Windows on November 21, 2026. This is a local implementation, not a deployed service or a certified manufacturing workflow.

## Lettering update — November 22, 2026

Version 0.6 adds eight locally bundled font styles and a real text-to-solid command.
All **31 tests pass**, including seven new lettering tests. Every font produces
closed geometry at its specified capital height and extrusion thickness. Tests
check actual counter topology, kerning/spacing, multiline alignment, all three
planes, accent normalization, bounded input validation, independent-letter
warnings, overlapping-letter union, editable project round trips and history.
Raised and recessed lettering are checked against expected material volumes and
export as valid single-shell STL meshes. The script B and O intentionally have
open bowls; this was checked against rendering the unmodified upstream TTF.

The actual browser created a multiline script part beside the previous 23-part
alien test scene (24 parts), then Undo/Redo restored 23/24. Edit lettering changed
its words and font while preserving placement. A separate plate was added,
positioned under the letters and joined through the normal UI. The export report
showed 61,390 closed triangles, two shells (the alien and the lettered plate),
177.86 × 41.20 × 120.00 mm and fit within the entered build volume. It correctly
warned about the two separate objects. Undo restored the separate editable text.
Unsupported emoji produced a visible error and disabled Apply without changing
the scene. Reload recovered all 25 parts and the editable words, font and size.
No browser console errors were reported. The compact font dialog, live outline
preview, text mesh and updated 10 mm grid label were visually reviewed.

The standalone generated label example measures 110 × 35 × 4.70 mm and exports
as **1,634 triangles, one closed shell**. Its `.bc3d` retains the separate base
and editable text. Native browser download completion and picker reopening
remain unverified, as noted below; the example files and schema round trip were
verified directly. No slicing, physical printing or strength test was performed.

Eight original TTFs and six OFL notices were downloaded from the official Google
Fonts repository at the commit recorded in `vendor/fonts/sources.json`. All 14
SHA-256 checks match. Converted font data carries distinct Caddy names and OFL
notices. FontTools was used only to prepare assets, with no added runtime package
or external font/generation API. All 13 original source app hashes still match.

An automatic approval review rejected clearing the nontrivial test scene. That
action was canceled; testing continued by adding alongside it and preserving it.

## Alien starter update - November 22, 2026

All 24 tests pass. The 35-template catalog now includes Cheeky alien: a fixed-pose cartoon blockout with a raised middle finger, facial recesses, separate editable eyes and limbs, and a standing base. The character has 23 editable parts and 75,184 source triangles. The 120 mm example exports as one closed shell with 58,974 triangles, bounds 65.72 x 41.20 x 120.00 mm and volume 44.31 cm3. Automated checks also validate the connected hand, actual removed facial material, project round trip, and single-shell exports at 60, 120 and 180 mm heights.

The actual browser added the character through the gallery, displayed front and back views and completed the same export check. Undo restored the empty scene; Redo restored all 23 parts. No browser console errors were reported. `scripts/alien-example.mjs` writes the editable project, STL and measured check report in `examples/`. No slicing or physical printing was performed. Display colors do not survive STL export. This is a starting character assembled from organic solids, not a finished sculpt; smooth anatomical transitions still need manual sculpting. No automatic organic blending/remeshing was added.

## Tool-library update — November 22, 2026

All 23 tests pass. The expanded catalog has 34 templates, including 20 original tool starters. Every default template is checked for valid named closed parts, its declared overall dimension, Z=0 placement and intended STL shell count. Every tool also passes the print checks after proportional scaling to 83% and optional fusion. The four-spacer set intentionally remains four shells.

Targeted intersection probes verify raised fork tines with an open slot and empty space underneath, the circular finger opening, five actual marking holes, blind hex pockets with solid bottoms, and the open V cradle. Marking-guide volume is compared to the plate volume minus five cylindrical bores. Tests also check original spacer thicknesses, size-axis scaling, legacy height compatibility and invalid mixed sizing requests. No topology validation threshold was weakened.

Browser insertion of a 100 mm ring-handle tool increased an existing 21-part test scene to 22; Undo restored 21 and Redo restored 22. In a fresh test scene, all five trim tools were inserted through the gallery and exported together as a closed 1,042-triangle mesh with five shells, 212 × 158 × 20 mm bounds and 98.63 cm³ volume. The check correctly reported five separate pieces and fit within the entered 256 mm volume. A scraper inserted as two editable parts; Undo removed both, and the fused option inserted it as one part.

These are software geometry checks, not evidence of strength, printability or physical fit. Raised tips may need supports or reorientation. Danny intends to wait for PETG before printing the tool prototypes. No printer commands were sent.

The new length/width labels, prototype notes and regenerated thumbnails were reviewed in the actual browser. A zero-size request was rejected without inserting anything. At 390 × 844, the dialog had matching 320 px content and scroll widths; the Add button was reachable by vertical scrolling. Browser recovery restored the five-tool scene after reloading, and the final console contained no errors. Native download completion remains subject to the earlier verification limit below.

Thumbnail rendering now uses a depth buffer so internal pocket faces do not paint across exterior walls; the old whole-triangle sorting could produce false-looking side openings. All 34 thumbnails were regenerated from their actual meshes. This adds no runtime package.

A local CLI template request for the fork at 135 mm returned one editable part with 21.6 × 135 × 14.4 mm dimensions through the existing service boundary. All 13 original source-file hashes still matched the pre-work snapshot after this update.

## Template-gallery update — November 22, 2026

The subsequent template-gallery update brings the suite to 19 passing tests. All 14 original starter assemblies are checked for named closed parts, exact overall height, placement on Z=0, expected shell counts after STL fusion, proportional resizing, optional fused output, fresh part IDs, project serialization, append placement without altering existing geometry, one-step undo/redo and invalid requests. The box/lid intentionally exports two shells; the other default starters export one connected shell.

Rounded capsule construction now uses a revolved profile instead of a convex hull of two spheres. This removes sliver triangles found at some non-integer stem lengths; a regression test covers narrow, long, flattened and spherical proportions.

Browser checks confirmed gallery previews and category/search controls, inserting an 11-part cat into a nine-part scene (20 parts total), undo back to nine and redo to 20, a rejected zero-height request without changing the scene, and insertion of a fused mug as one additional part. The combined scene exported a closed 48,990-triangle mesh with 11 shells and correctly reported that its 312.62 mm width exceeded the entered 256 mm volume. These are software checks, not slicing or physical-print validation.

### Earlier shape-library checks

The shape library contains 30 solids. Its earlier suite passed all 14 tests. Every shape is checked for closed topology, one connected shell, positive volume, exact outer dimensions and binary STL generation. Additional checks verify real openings in tubes, frames, rings, gear blanks, arches and bowls; axis wall dimensions; cone volume; configurable taper, star points and gear teeth; rejection of invalid parameters; and booleans/project round trips for new shapes.

The actual browser created a capsule, torus, seven-point star, arch, bowl, sixteen-tooth gear blank, egg, teardrop and I beam through the updated controls, then placed them with typed positions. The grouped dropdown, shape descriptions, starter sizes and conditional controls rendered successfully. These checks used a separate browser origin from the user's existing project. The native file-dialog, physical touch-device and Bambu slicing limits below still apply.

## Automated geometry checks

The original nine tests, retained in the expanded suite, cover:

1. Exact solid bounds, positive volume, closed topology and actual rounded geometry.
2. Through-hole subtraction with a translated cutter and rejection of an empty result.
3. Overlapping-solid union and intersection against known expected volumes.
4. Non-convex profile extrusion in all three working planes and rejection of crossed outlines.
5. World transforms compared with Three.js matrices.
6. Pull, push, grab and smooth vertex operations; a local brush leaves the opposite hemisphere untouched and retains edge closure.
7. Subdivision preserves box dimensions; an excessive resolution request is rejected before allocation.
8. Binary STL triangle count and coordinates, placement at Z=0, disconnected-shell reporting and build-volume overflow reporting.
9. Exact JSON project round trip, mesh undo/redo restoration and invalid mesh/transform/command rejection.

JavaScript syntax checks passed. A version 1 CLI primitive request produced a valid JSON response through the same engine used by the browser worker. No hosted generation service was called.

## Actual browser exercises

| Workflow | Observed result |
| --- | --- |
| Rounded CAD part and hole | Created a 60 × 40 × 12 mm rounded box, moved a 12 mm cylinder through it and subtracted it. Export report: 704 triangles, one closed shell, exact outer dimensions, approximately 26.58 cm³. |
| Sketch reference | The built-in practice PNG went through the same image-import handler as the file input. Reference plane rendering, opacity and locked offsets worked. Two-point calibration and a traced rectangle produced a real 60 × 36 × 8 mm extrusion. The editable outline remained available. |
| Typed and direct transforms | Applied exact position, size and a 30° rotation. Dragging the move handle changed the numeric position. |
| Sculpting | Created the full-body blockout, viewed its front/back/perspective and brushed its surface. Undo and redo restored the stroke. A subsequent export report showed 17,964 triangles, one closed shell and 54 × 42 × 146.5 mm bounds, with the sculpt self-intersection limitation shown. |
| Recovery | Reload restored the figure from IndexedDB. |
| Selection | Base/cutter ordering worked with Shift selection and the part-list checkboxes; two selected parts were shown correctly. |
| Responsive layout | Inspected desktop at 1440 × 900 and a narrow viewport at 390 × 844. The narrow layout had no horizontal overflow and placed the canvas above the tool controls. |
| Existing pallet planner | The sample optimized to two pallets with 108 boxes and a 58-inch maximum loaded height. |
| Existing DXF blueprint | The supplied door DXF loaded seven supported entities and generated a blueprint sheet. The unsupported TEXT entity was reported. |
| Browser errors | No console errors were reported during the final 3D and legacy-app checks. |

The preview screenshots alongside the project folder show actual rendered UI, not mockups.

## Verification limits

- Browser automation did not complete native file chooser/download event handling. Save and STL controls reached their download-request state, but completed browser file delivery was not verified. Opening a downloaded `.bc3d` through the native picker also remains a manual check. The schema round trip and generated example files were verified independently in Node.
- The practice image exercised decoding, reference display, calibration, tracing and extrusion. Picking an arbitrary image through the operating system dialog remains a manual check.
- Touch layout and selection controls were inspected, but sculpt/orbit gestures were not tested on physical touch hardware.
- No Bambu Studio import/slice or physical print was performed. The supplied STL was checked as binary geometry in millimeters; slicing, supports, thin features and actual printer fit must be reviewed in the slicer.
- Edge closure and positive volume do not prove absence of self-intersections or sufficient wall thickness. Sculpting can create problematic surfaces. The export report states this limitation.
- CAD rounding currently applies to all edges of a newly created rounded box. Arbitrary selected-edge fillets and a parametric feature history are not implemented. Sculpting has fixed mesh topology with subdivision, not voxel or dynamic-topology remeshing.

## Source isolation

The original app at `C:\Users\redbu\Projects\blueprintcaddy\blueprint-app` was read and copied, including its existing local changes. The new app is a separate folder without the original Git or deployment settings. All 13 original source-file hashes matched the pre-work snapshot after implementation; the original Git modifications remained unchanged.
