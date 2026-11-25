# Blueprint Caddy's own geometry service boundary

## Implemented now

`studio/geometry.js` exports `createGeometryEngine()`. Its `execute(command, payload)` boundary has an allowlist of operations and is independent of the DOM and renderer. The browser calls it through `studio/geometry-worker.js`; Node tests and `scripts/geometry-cli.mjs` call the same implementation locally. This is an internal software boundary, not a deployed or authenticated HTTP API.

The version 1 CLI request envelope is:

```json
{"version":1,"command":"primitive","payload":{"kind":"rounded","width":60,"depth":40,"height":12,"radius":3}}
```

Run `node scripts/geometry-cli.mjs request.json response.json`. The JSON response includes `version` and `result`. A `print` request also writes a binary STL alongside the response.

| Command | Input | Result |
| --- | --- | --- |
| `primitive` | kind, width, depth, height, shape-specific parameters | Indexed triangle mesh |
| `extrude` | Closed 2D points, depth, XY/XZ/YZ plane | Indexed solid mesh |
| `combine` | Ordered parts and union/subtract/intersect | Mesh in world coordinates |
| `refine` | Part and target edge spacing | Denser mesh in world coordinates |
| `print` | Parts and X/Y/Z build volume | Mesh statistics, warnings and STL bytes |
| `template` | id, optional size in mm, optional joined boolean; legacy height also accepted | Named editable parts, dimensions, description note |
| `text` | text, font ID, height, depth, spacing, align, plane | `{mesh, source}` with normalized editable settings |
| `textPreview` | Same lettering settings | SVG path strings and actual outline width/height, before plane rotation |

Parts contain an indexed mesh, position, Euler XYZ rotations in degrees and positive scale. Coordinates and exports are millimeters. The renderer-independent `mesh.js` also contains brush deformation, topology statistics, STL encoding, schema validation and history. Invalid inputs and empty solid operations throw; browser mutations are committed only after success, and failed operations preserve the model.

Example text request: `{"version":1,"command":"text","payload":{"text":"DANNY","font":"sans-bold","height":14,"depth":2,"spacing":0,"align":"center","plane":"XY"}}`.
Font IDs are `sans`, `sans-bold`, `serif`, `serif-bold`, `tall`, `script`, `stencil`,
and `mono`. Height measures H in mm, depth is extrusion thickness, spacing is
additional inter-character spacing in mm. Defaults are 12, 2, 0, center and XY.
Limits: 120 characters, three lines, height 1–150, depth 0.2–100, spacing −2–20,
60,000 flattened outline points and 3,000 mm extent. Quadratic/cubic curves use
adaptive subdivision at 0.015 mm control-point flatness before clipping.
Glyphs use nonzero fill individually and are unioned before extrusion. Missing
glyphs are rejected. Preview paths use the same layout; there is no complex-script
shaping, font upload or curved-surface text wrapping. An editable part stores the
normalized settings in `textSource`; ordinary mesh operations remove that metadata.

The 30 supported primitive kinds and their controls are declared in `studio/solid-library.js`, shared by the editor and headless engine. Extra parameters include `wall`, `radius`, `opening`, `topRatio`, `points`, `innerRatio`, `teeth`, `rootRatio` and `bore`; only controls declared for the selected kind are used. Percentage parameters use 0–100 units rather than fractions. Every primitive is centered on its outer bounds, with the requested width/depth/height. The editor separately places its bottom on the build plane. The saved project format remains version 1 and existing projects remain compatible.

## Path to selling our own API

`studio/templates.js`, `studio/tool-templates.js` and `studio/figure-templates.js` define 35 original assembly recipes. A request such as `{"version":1,"command":"template","payload":{"id":"cat","size":100,"joined":false}}` produces named parts using the same primitive, profile-extrusion and boolean operations. The catalog declares which overall dimension `size` controls: height for the original 14 models and the alien character, length or width for the 20 tool models. `{"id":"trim-fork","size":150}` creates the 150 mm long fork. `{"id":"cheeky-alien","size":120}` creates the 23-part character at 120 mm tall. Size scales the whole assembly proportionally and places its bottom at Z=0. The original `height` parameter still sets the Z dimension for existing clients; supplying both `height` and `size` is rejected.

IDs are allowlisted and generated parts have fresh identities. The editor adds the result beside existing parts in one undoable transaction, subject to the normal part and triangle limits. Joined output fuses overlaps but does not bridge separate components such as the box lid or spacer set. Tool recipes remain prototypes; successful command execution does not certify material, fit, strength or printing performance.

Wrap this boundary in a separately operated service once the API product is scoped. Keep the geometry worker isolated per job, version command schemas, enforce CPU/memory/time/request limits at the process boundary, add authenticated customer keys, tenant isolation, job persistence, idempotency and output storage. Build a measurable quality corpus of real customer examples and document operation guarantees. Decide hosting, rate limits, metering, pricing, retention and support before launch. Browser timeouts alone are not adequate isolation for a multi-tenant service.

Current ownership means operating the service, controlling its application code, endpoints and product contracts. It does not transfer ownership of Three.js or Manifold, or make their algorithms proprietary to Blueprint Caddy. Retain third-party licenses and relevant attribution in distributions. A public API, billing, accounts and hosting have not been created.

## Separate long-term generation program

The delivered editor does not contain an image-to-3D AI model. Building a proprietary generator is a separate research and product program: define desired output quality and topology, obtain a rights-cleared training/evaluation dataset, define multiple-view and single-view ambiguity handling, establish a baseline, select or develop architecture, and evaluate geometry and print suitability on a held-out corpus. Decide independently whether any commercially usable self-hosted model is an acceptable temporary baseline or whether every learned model must be trained in-house.

Model training, buying compute, paid inference and public deployment need their own explicit scope and budget. No such spend occurred here. No external hosted generation API is part of this editor.

Further manual-editor work can proceed independently: adaptive remeshing, more precise surface operations, selected-edge fillets, stronger intersection/thickness diagnostics, richer sketch constraints and structured edit history. None of these future capabilities is claimed as delivered.
