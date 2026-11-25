# Local outline fonts

The eight **Caddy** outline faces are converted, Latin-subset derivatives of the
following independently designed fonts. The Caddy names distinguish these
modified versions; they do not mean Blueprint Caddy invented the type designs.
Both the originals and the converted outline data are distributed under the
**SIL Open Font License 1.1**. Their individual copyright notices and complete
licenses are retained in the linked files.

| Modified face | Original source | Copyright / license |
| --- | --- | --- |
| Caddy Sans; Caddy Sans Bold | Barlow Regular; Barlow Bold | Copyright 2017 The Barlow Project Authors. [OFL](barlow/OFL.txt) |
| Caddy Serif; Caddy Serif Bold | Crimson Text Regular; Crimson Text Bold | Copyright 2010 The Crimson Text Project Authors. [OFL](crimsontext/OFL.txt) |
| Caddy Tall | Anton | Copyright 2020 The Anton Project Authors. [OFL](anton/OFL.txt) |
| Caddy Script | Lobster | Copyright 2010 The Lobster Project Authors, Reserved Font Name Lobster. [OFL](lobster/OFL.txt) |
| Caddy Stencil | Allerta Stencil | Copyright 2010 Matt McInerney, Reserved Font Name Allerta. [OFL](allertastencil/OFL.txt) |
| Caddy Mono | Rubik Mono One | Copyright 2015 The Rubik Project Authors. [OFL](rubikmonoone/OFL.txt) |

`sources.json` records the pinned Google Fonts repository commit, exact source
URLs and SHA-256 hashes of every original TTF and license. The TTF files are
unmodified. `outlines/*.js` contains the derived, renamed outline data, metrics
and horizontal kerning. Keep these notices and licenses with distributions.
The OFL permits bundling subject to its conditions; it does not permit selling
the font files on their own or relicensing the fonts as proprietary application
code. The OFL does not require the models made with them to use the OFL.

`scripts/build-fonts.py` uses FontTools 4.60.1 only when rebuilding these assets.
The application does not require Python, FontTools, internet access, a font CDN
or a hosted lettering service. FontTools is an external open-source build tool:
https://github.com/fonttools/fonttools (MIT license).

The outline subset supports basic Latin, available Latin-1 accents, selected
punctuation and symbols. Unsupported characters are rejected. This adapter does
not implement complex-script shaping, bidirectional text, contextual alternates,
ligatures or variable-font controls. Script letter connections follow the
stored outlines and spacing; they are not guaranteed to make a single solid.
