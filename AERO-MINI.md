# Aero Mini — editable RC boat prototype

The first layout follows Danny's supplied Aero-2 concept sheet: a 10 ft × 4 ft
boat reduced to a 14 in × 5.6 in hull (355.6 × 142.24 mm), approximately 1:8.57.
The seat tops are 88.9 mm above the keel, matching the reference's proportional
3.5 in visual height. The rudder extends below the keel and aft of the transom;
14 inches describes the hull, not the complete length including appendages.
Hull depth is a separate 52 mm prototype parameter, not a measured draft.

This is an original, faceted CAD interpretation of the artwork. The images do
not contain hull offsets or measured underwater sections. Their full-size
weight, capacity, speed, budget and stability statements are unverified concept
claims and have not been used as engineering evidence.

## Open and change the master

1. Save any current work in Blueprint Caddy, then refresh the local app.
2. Choose **Build → Aero Mini boat**, or open `examples/aero-mini.bc3d`.
3. Set length, beam, hull depth, nominal wall and fit clearance. Expand **Motor
   and steering reservations** for motor size, shaft tube, shaft angle and post.
4. **Build/Rebuild Aero Mini** generates separate parts. **Save project** retains
   both their meshes and the recipe. Rebuild replaces manual changes to the
   generated parts; Undo restores the previous version. Other parts are kept.
5. **Check & export STL → Export component** exports one named part. Blue reference
   hardware is excluded. Do not join the complete assembly before exporting.

The motor support changes shape when its diameter/length settings change. This
is CAD adjustability; it is not a universal physical mount. Switching motor
sizes can require a new saddle, coupling, shaft arrangement or propeller.
The current saddle is a strap-retained envelope, with a conformal bonding base.
An oval motor can needs measured pads or a tailored saddle before final use.

Regeneration checks nominal part/hardware overlap and rejects conflicting
dimensions before replacing the model. It does not validate wires, hose bends,
linkages, tolerances, motor cooling or component performance. Larger dimensions
can exceed the two-section print layout; the export check reports this.

## Parts and interfaces

Twelve printable components are supplied: bow hull, stern hull, interior seam
sleeve, foredeck, cockpit deck, two seats, motor saddle, electronics enclosure,
enclosure lid, rudder blade/post sleeve, and rudder transom bracket.

- Hull sections meet near the middle. The separate internal sleeve spans the
  seam with nominal 0.35 mm adhesive clearance. It is a bonded joint prototype,
  not a proven watertight mechanical joint. Test a small seam coupon first.
- Both deck sections are removable and sit on a supporting rim. Deck fastening,
  gasket details and positive location need final design. The cockpit has a real
  floor; it is not an open hole into the hull.
- The motor and inclined shaft route reserve space at the stern. The 6 mm tube
  opening is provisional, with an internal bonding boss. Use a real metal shaft,
  bearing/stuffing tube, coupling, thrust arrangement and propeller. The blue
  disk only represents a 24 mm propeller clearance envelope.
- The external rudder has a bore for a separate metal post. The blade clears
  the bracket and nominal propeller at ±35 degrees. A steering horn, servo mount,
  pushrod, travel stops and post retention still need measured hardware.
- The electronics enclosure has a continuous top sealing land, a separate lid,
  four blind pilot holes and a nominal 1 mm flat gasket gap. The lid has clearance
  holes. Choose actual screws, gasket, compression and cable glands before use.
  Blank side walls avoid unsealed cable holes at this stage. Waterproofing is
  a design target, not a tested rating. Battery, ESC and receiver shapes are
  provisional packing envelopes; they are not a verified compatible package.

The supplied motor reservation is 28 mm diameter × 38 mm body length, not a
verified 380 product specification. The builder accepts smaller body envelopes
for comparison with the proposed 130 motor. The controller, radio, battery and
motor have not been selected or purchased. The latest spoken price correction
was about $8 for the 130 candidate; this is not a verified seller quote.

## Export and manufacturing status

Every default STL is a closed, consistently oriented single solid and fits
256 × 256 × 260 mm in its saved orientation. This is the X2D main-nozzle build
envelope; auxiliary/dual-nozzle space differs. Confirm the actual printer/nozzle
profile and brim/support margins in Bambu Studio.
Source: https://blog.bambulab.com/xcellence-made-simple-bambu-lab-presents-the-x2d/

STLs use millimeters and are lowered to Z=0 individually. They retain assembly
orientations; choose print orientations and supports in the slicer, particularly
for the cockpit floor, overhanging fittings and seats. Inspect every layer.
Geometry closure is not evidence that a printed wall or assembled seam will
hold water. No filament quantity, print time, finished weight, flotation, trim,
stability, thrust or leak performance has been validated. No print job was sent.

Before a powered test: confirm hardware dimensions and voltage/current ratings;
complete mount fasteners, deck retention, shaft seals and steering linkage;
slice to estimate mass; then dry-fit, leak-test and check flotation/trim with
representative component weights. Test motor current and temperature with the
chosen propeller. Keep the initial test controlled and recoverable.

## Rebuild files without the browser

From the BlueprintCaddy3D folder with Node.js:

```sh
node scripts/aero-mini-export.mjs ../AeroMini ../AeroMini/Aero-Mini-parameters.json
```

This writes the master and print-only projects, separate STLs, a checks report
and three renderings. It also updates `examples/aero-mini.bc3d`. Keep a copy of
any manual edits before regenerating the same destination.

Relevant source: `studio/aero-mini.js`, `studio/geometry.js`, and
`tests/aero-mini.test.mjs`. The app's existing geometry libraries stay local.
The original Blueprint Caddy source project was not changed.

## Jove and future scale

Jove's first image-to-3D experiment did not demonstrate image-specific
reconstruction and is not connected to this boat generator. Aero Mini is built
deterministically from dimensions and the supplied visual references. There is
no external generation, credit charge, or AI-generated hidden hull geometry.

The recipe is editable, but the controls are bounded to small RC prototypes.
They are not a full-size boat engineering system. Future full-size designs need
new structure, joints, material qualification, flotation and stability analysis,
load testing and propulsion engineering; enlarging this mesh is insufficient.

The geometry and export tests passed. Interactive verification of the new
browser controls was blocked by a preview connection timeout, so that remains
an explicit check for the next app session.
