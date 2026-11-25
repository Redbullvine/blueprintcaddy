# Lettering and fonts

Refresh the running app, then choose **Build → Lettering & fonts**, just below
Browse templates. Eight local styles are included: Sans, Sans Bold, Serif,
Serif Bold, Tall, Script, Stencil and Mono. The preview shows the same outlines
used to construct the solid, including the openings inside letters.

1. Type your text and choose a font. Use up to 120 characters on three lines.
2. Set **Capital height** and **Thickness** in millimeters. Capital height
   measures the letter H; rounded overshoot, accents and descenders can make
   the actual outline taller. Its measured width and height appear below the preview.
3. Set extra letter spacing, multiline alignment and the Top, Front or Right plane.
4. Choose **Add 3D lettering**. It is added beside any existing parts. Use the
   normal Move, Rotate, Scale or exact position boxes to place it.
5. Select the text part and choose **Edit lettering** to change its words,
   font, height or thickness. Its current transform and color are preserved;
   an existing Scale transform still multiplies the new text dimensions.

Each text object is one editable part, but its letters can be disconnected
pieces. Save a `.bc3d` project to retain the text settings. Undo and Redo cover
creation, edits and solid operations. Joining, cutting, subdividing or sculpting
converts lettering into an ordinary editable mesh; Undo restores its text settings.

## Raised letters on a flat base

For a base with its top at **Z = 3 mm**, add Top-plane text **2 mm thick** and set
the text's Z position to **2.7 mm**. The 0.3 mm overlap connects the solids and
leaves 1.7 mm of raised lettering. Center the text over the base, select both
and choose **Join selected**, or leave them separate in the project and let
Check & export STL fuse their overlaps. Merely touching can be unreliable;
make a definite overlap and inspect from the side.

## Recessed lettering

Select the base first and the text second. For a base with its top at **Z = 3 mm**,
place **2 mm thick** Top-plane text at **Z = 2.2 mm**, then choose
**Cut second from first**. The text crosses the top face and cuts a 0.8 mm recess.
Check the remaining bottom thickness before export. The text is the cutting tool
and disappears after the cut; Undo brings it back.

`examples/lettered-label.bc3d` contains a rounded plate and separate editable
DANNY lettering. `examples/lettered-label.stl` fuses them into one closed solid.
This is a software-checked example, not a physically tested print.

## Practical limits

- Each grid square is **10 × 10 mm**. Numeric dimensions and coordinates use mm.
- Thin serifs and small script strokes may be too fine for a particular nozzle.
  Geometry closure does not certify minimum wall thickness or print quality.
- Stencil styles intentionally leave gaps. Other fonts may also have open
  shapes; the script B and O deliberately have open bowls. The app preserves them.
- Latin letters, numbers and the bundled fonts' supported accents/punctuation
  work. Missing glyphs produce a visible error. There is no font-file upload,
  emoji modeling, complex-script shaping or automatic curved-surface wrapping.
- No hosted generation or font API is called. The type designs come from
  licensed third-party fonts, with renamed derivatives; see
  `vendor/fonts/NOTICES.md`. They are not internally invented typefaces.

No print job is sent by the app. Review the STL's layers in your slicer.
