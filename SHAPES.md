# Shape library — 30 solids

Open **Build → Shape**. The menu is grouped by purpose. Choose **Use starter size** for a suitable starting scale, or retain and edit your own dimensions. Width X, depth Y and height Z always mean the actual outer bounding dimensions in millimeters. Changing menu settings does not alter an already-created part.

| Group | Shapes |
| --- | --- |
| Basic solids | Box; rounded box; cylinder / ellipse; sphere / ellipsoid |
| Tapers & polyhedra | Cone; tapered cylinder; pyramid; tetrahedron; wedge / ramp |
| Prisms | Triangular; pentagonal; hexagonal; octagonal |
| Organic forms | Capsule / rounded stem; hemisphere / dome; egg; teardrop body |
| Hollow & curved | Open bowl; tube / washer; rectangular frame; torus / rounded ring; arch |
| Structural profiles | L angle; T section; U channel; I beam; cross section |
| Decorative profiles | Star prism; heart prism; gear blank with straight teeth |

## Useful starting points

- **Cherry stems and limbs:** use Capsule, then make width and depth small and height longer. Rotate the part into place. Overlap connecting pieces before joining. A capsule has rounded ends but does not bend along a curve.
- **Washers:** use Tube with a small height and your wall thickness. A circular tube's inner diameter is its outer diameter minus twice the wall value.
- **Curved rings:** use Torus. Opening is the hole size as a percentage of outer width/depth; height controls vertical thickness. Unequal dimensions produce an elliptical ring or cross-section.
- **Arches:** width spans X, depth follows Y, and the arch stands along Z. The opening is open at the bottom.
- **Stars:** choose 3–16 points. A smaller inner-radius percentage creates deeper notches. Height is the solid extrusion depth.
- **Gear blanks:** choose 6–40 straight teeth, root radius and an optional center hole. These are design blanks; they are not calculated involute gears or guaranteed mating parts.
- **Sculpting:** egg, droplet and capsule are complete 3D bodies. Prisms are closed extrusions. Subdivide before attempting local brush detail on broad, sparsely triangulated faces.

All shapes support move/rotate/scale, duplication, joining/cutting, project saving and STL checks. Selecting a menu shape or choosing starter dimensions leaves the current model intact until **Add solid** is pressed. Undo removes a newly added part.

## Dimensions and limitations

Wall values for ellipses, bowls and curved arches specify offsets along their construction axes; they do not guarantee constant surface-normal thickness. Nonuniform scaling after creation changes wall thickness too. Odd-sided polygon profiles are fitted to their requested bounding width/depth, so equal width/depth does not necessarily produce a regular polygon. Shape creation is mesh-based, without an editable parameter history after adding a part.

## Loading this update

Save any current project before refreshing the browser. The new Build panel says **30 shapes**. Project files from the first release remain compatible. If using an extracted older package, extract the updated ZIP into a separate folder and run its `Start-Studio.cmd`; stop the old server before starting another on the same port.
