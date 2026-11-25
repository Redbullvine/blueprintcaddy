# Editable template starters

Refresh the app, then choose **Build → Browse templates**. There are 35 editable starters. Search by name or filter by category. Pick a starter, set the displayed overall height, length or width, and choose **Add to workspace**. Existing work stays in place; the new assembly is placed beside it.

**Cheeky alien** adds a fixed-pose character with 23 named editable parts, a raised middle finger, large tilted eyes, facial recesses and a standing base. Default height is 120 mm. Its overlaps fuse into one connected solid for STL export. Leave the parts editable to adjust proportions, or fuse and sculpt. This is a cartoon starter with fixed mesh topology; supports and small-feature strength remain untested. Its editable example and monochrome STL are in `examples/`.

| Category | Starters |
| --- | --- |
| Figures | Human figure; head and shoulders; little robot |
| Animals | Standing dog; sitting cat; rabbit |
| Objects | Pair of cherries; static toy car |
| Containers | Mug with handle; box and separate lid; tapered planter with drain |
| Practical parts | Drilled L bracket; phone stand; key tag blank |
| Trim tools | Slim bent trim wedge; angled clip fork; wide panel fork; ring-handle clip fork; broad trim paddle |
| Scrapers & finishing | Wide handled scraper; narrow handled scraper; corner finishing paddle |
| Sanding tools | Handled sanding block; detail sanding stick; curved sanding former |
| Layout & guides | Corner alignment square; 45-degree layout triangle; round-stock center finder; five-hole marking guide; V-shaped alignment cradle |
| Workshop aids | Four spacer blocks; tapered spacer shim; small parts tray; twelve-pocket bit holder |

Leave **Fuse overlapping parts** unchecked to keep named pieces independently editable. Click a part in the model list to move, rotate, resize or recolor it. New template pieces are initially selected together for convenient joining or deletion; the properties panel edits the first selected part, and manipulation handles require one selected part.

Enable fusing when you want one mesh for sculpting. It removes overlapping interior surfaces but does not bridge gaps. The box and its separate lid remain disconnected pieces even when stored in one mesh. Undo restores the workspace before the entire template addition, and redo adds it again. Saving a project retains the generated meshes and individual parts.

The displayed overall size scales the complete template proportionally, including walls, holes, slots and spacing. The axis is chosen to suit the object: height for the original starters, length or width for tools. After adding a template, its geometry is no longer linked to its creation settings. For a different overall starting size, undo and insert it again, or adjust the individual parts. Spacer names describe their thickness at starter size only.

These are original procedural starting models, not finished anatomical sculptures, articulated toys or certified engineered products. Animal and figure pieces are intended for further shaping. The car's wheels do not turn. Box/lid fit, phone-stand stability, bracket loading, wall thickness, supports and material suitability need review for your use. Check and slice each final model before printing.

The gallery images are generated from the same real meshes used on insertion. The templates use the existing local geometry libraries and add no hosted generation calls, downloaded model packs or new runtime dependencies.

Tool entries identify themselves as prototypes. The five trim-tool models have real bent side profiles, tapered ends and cut slots; the ring handle has a through opening. The guides have actual open channels or holes, and the bit holder has blind hex pockets. See `TOOLS.md` for dimensions, physical testing limits and material context. Geometry checks do not certify functional performance.
