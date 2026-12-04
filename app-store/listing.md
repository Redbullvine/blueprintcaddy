# Blueprint Caddy App Store listing draft

## US English metadata

| Field | Proposed value |
| --- | --- |
| Name | Blueprint Caddy |
| Subtitle | 3D Modeling & Printing Tools |
| Primary category | Productivity |
| Keywords | CAD,STL,mesh,sculpt,sketch,extrude,3D print,template,model editor,geometry |
| Promotional text | Start with a shape or sketch, refine it in 3D, and export an STL for your slicer. |
| Marketing URL | https://blueprintcaddy.app/ |
| Support URL | Pending a public support page with Fatanett’s approved contact details |
| Privacy policy URL | Pending a public policy page with Fatanett’s approved contact details |

The website title is **Blueprint Caddy 3D Modeling and Printing Tools**. The App Store name and subtitle preserve that positioning within Apple's 30-character limits.

## Description

Turn a sketch or a simple shape into a 3D model you can prepare for printing. Blueprint Caddy gives you a Studio for dimensioned modeling, sketching, sculpting, and STL export.

- Add solids, set exact dimensions in millimeters, and combine or cut parts.
- Trace a reference image, close an outline, and extrude it into a solid.
- Shape meshes with sculpt brushes or start with an editable model template.
- Check whether the mesh is closed and fits the build dimensions you enter, then export an STL for your slicer.
- Save editable Blueprint Caddy project files so you can return to a model later.

## Screenshot sequence

Capture the final iOS build using a clean install and non-customer sample models. Show the app in use. Check the current required iPhone Dynamic Island size and iPad 13-inch size in Apple’s specifications. Use a supported simulator resolution as captured, keeping the project and captions consistent across device families.

| Order | Caption | Screen to capture |
| --- | --- | --- |
| 1 | Build with exact dimensions | A complete, original sample model and its dimension controls |
| 2 | Turn a sketch into a solid | A closed, dimensioned outline and the resulting extrusion |
| 3 | Refine the shape by hand | Sculpt mode on an original figurine, with the brush controls visible |
| 4 | Check it before you slice | A successful closed-mesh report, entered bed size, and STL export control |
| 5 | Save and share your work | The verified iOS Files or share workflow, without personal paths or names |

Use the approved logo master to prepare the 1024-by-1024 app icon. Preview the icon at Home Screen sizes in Xcode and replace the generated template icon before producing a release candidate. Logo approval and simulator captures are pending.

## Draft review notes

Blueprint Caddy is a local 3D editor. Suggested review flow after native file integration is verified. Open 3D Studio, choose Create a solid, enter dimensions, and use Check & export STL. Choose Run checks, then export the STL using the native file action. Open a new project and import the sample `.bc3d` file provided for review. No sign-in is required for these flows.

[Apple app information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/) · [Apple screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [Apple app icon setup](https://developer.apple.com/help/app-store-connect/manage-app-information/add-an-app-icon/)
