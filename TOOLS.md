# Tool starters

Version 0.4 adds 20 original editable tool starters to the 14 existing models. In **Build → Browse templates**, choose a tool category or search its name. Set its overall length or width, then add it to the workspace. These are geometry prototypes for practicing, fitting and redesigning. No physical print or strength test has been performed.

The trim-tool family is inspired by the general forms in Danny's reference photo. The dimensions below are our design choices; they were not measured from that photo or copied from a manufacturer's CAD file. No downloaded model pack, paid generation API or new geometry dependency was added.

| Starter | Default overall size | Useful features |
| --- | --- | --- |
| Slim bent trim wedge | 150 mm long | 16 mm wide body; raised blunt tapered tip |
| Angled clip fork | 150 mm long | 24 mm wide; round-ended 7 mm open slot |
| Wide panel fork | 150 mm long | 38 mm wide; 12 mm open slot; higher tip |
| Ring-handle clip fork | 158 mm long | 27 mm finger opening; bent fork with 8 mm slot |
| Broad trim paddle | 125 mm long | 48 mm wide; two blunt tapers and raised end |
| Wide handled scraper | 110 mm long | 65 mm tapered blade; separate overlapping handle |
| Narrow handled scraper | 125 mm long | 25 mm tapered blade; separate overlapping handle |
| Corner finishing paddle | 60 mm wide | Flat 4 mm spreader with a chamfered corner |
| Handled sanding block | 105 mm long | 65 mm sole; separate rounded grip |
| Detail sanding stick | 141.5 mm long | 14 mm narrow backing and enlarged grip |
| Curved sanding former | 105 mm long | Half-ellipsoid backing for curved surfaces |
| Corner alignment square | 100 mm wide | Two upright perpendicular faces |
| 45-degree layout triangle | 100 mm wide | Open-center right isosceles triangle |
| Round-stock center finder | 98 mm wide | 90-degree fence; separate bisecting marking edge |
| Five-hole marking guide | 120 mm wide | Five 3 mm holes at 20 mm spacing |
| V-shaped alignment cradle | 65 mm long | 90-degree open V; 10 mm solid bottom |
| Four spacer blocks | 104 mm assembly width | Separate 2, 4, 6 and 8 mm thick blocks |
| Tapered spacer shim | 100 mm long | 25 mm wide; thickness rises from 1 to 8 mm |
| Small parts tray | 100 mm wide | 70 mm depth; 18 mm height; 3 mm walls and bottom |
| Twelve-pocket bit holder | 92 mm wide | Blind hex pockets, 8 mm across flats, 4 mm bottom |

Resizing changes every dimension proportionally, including slot widths, edge thickness, hole spacing and clearances. The initial sizes in names and descriptions do not update after scaling. Check the actual dimensions after editing. An exact nominal mesh dimension does not guarantee an exact printed dimension.

Keep **Fuse overlapping parts** off to edit separate handles, soles and guide pieces. Boolean-cut objects such as the forks are single meshes; their slots can be altered using additional solids and Cut or Join. There is no parametric feature history for independently changing an existing slot. The four spacer blocks remain four disconnected pieces even when fused into one mesh.

For the center finder, seat round stock against both inner fence faces and mark along the inner straight edge of the diagonal blade. Rotate the stock and repeat to locate the intersection. Verify this on a test piece; it is not a calibrated measuring instrument. The pencil-hole guide is for marking and does not provide hardened drill bushings. The bit holder stores bits; it does not apply torque. Sanding forms require an abrasive sheet attached by the user.

## Material and print limits

Danny plans to wait for PETG before printing these tool prototypes. The templates can be opened and edited now. This app does not connect to or send jobs to a printer.

Basic PLA is useful for visual models and checking fit. PETG is a reasonable material to evaluate for many everyday workshop parts because it generally tolerates more flex and heat than basic PLA. That is a starting point for testing, not a strength rating for any template. Material formulation, drying, layer direction, walls, thin tips and printing settings all affect the result. Printed pry tips need physical trials, and their surfaces may scratch the workpiece. Geometry closure alone cannot establish functional suitability. [PLA material guidance](https://help.prusa3d.com/article/pla_2062) · [PETG material guidance](https://help.prusa3d.com/article/petg_2059)

Inspect the final orientation, every sliced layer, supports and working clearances in Bambu Studio. Raised tips may require support or a different orientation; the default placement is for modeling and is not an optimized printing prescription.

The template module uses the same locally operated primitive, profile-extrusion and boolean command interfaces as the editor. Three.js and Manifold remain third-party dependencies with their included licenses; the new recipe code and generated previews are application code. Functional category references: [Lisle's trim-tool description](https://www.lislecorp.com/specialty-tools/body-trim-tool-set-3-piece) and [Starrett's center-head explanation](https://www.starrett.com/news-events/frequently-asked-questions-on-the-starrett-combination-square). No supplier performance claim is transferred to these prototypes.
