// Metadata for the locally bundled OFL outline fonts.
export const FONTS = Object.freeze([
  {
    "id": "sans",
    "label": "Caddy Sans",
    "sourceName": "Barlow Regular"
  },
  {
    "id": "sans-bold",
    "label": "Caddy Sans Bold",
    "sourceName": "Barlow Bold"
  },
  {
    "id": "serif",
    "label": "Caddy Serif",
    "sourceName": "Crimson Text Regular"
  },
  {
    "id": "serif-bold",
    "label": "Caddy Serif Bold",
    "sourceName": "Crimson Text Bold"
  },
  {
    "id": "tall",
    "label": "Caddy Tall",
    "sourceName": "Anton"
  },
  {
    "id": "script",
    "label": "Caddy Script",
    "sourceName": "Lobster"
  },
  {
    "id": "stencil",
    "label": "Caddy Stencil",
    "sourceName": "Allerta Stencil"
  },
  {
    "id": "mono",
    "label": "Caddy Mono",
    "sourceName": "Rubik Mono One"
  }
]);
export const FONT_BY_ID = Object.fromEntries(FONTS.map(f => [f.id, f]));
