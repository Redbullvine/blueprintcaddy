"""Rebuild the local outline fonts with FontTools 4.60.1 (build-time only).

Input TTFs remain unmodified in vendor/fonts with upstream OFL notices and
source hashes. The converted/subset outline fonts have distinct Caddy names.
Run: python scripts/build-fonts.py
"""
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen

ROOT = Path(__file__).resolve().parents[1]
FACES = [
    ('sans', 'Caddy Sans', 'barlow/Barlow-Regular.ttf', 'Barlow Regular'),
    ('sans-bold', 'Caddy Sans Bold', 'barlow/Barlow-Bold.ttf', 'Barlow Bold'),
    ('serif', 'Caddy Serif', 'crimsontext/CrimsonText-Regular.ttf', 'Crimson Text Regular'),
    ('serif-bold', 'Caddy Serif Bold', 'crimsontext/CrimsonText-Bold.ttf', 'Crimson Text Bold'),
    ('tall', 'Caddy Tall', 'anton/Anton-Regular.ttf', 'Anton'),
    ('script', 'Caddy Script', 'lobster/Lobster-Regular.ttf', 'Lobster'),
    ('stencil', 'Caddy Stencil', 'allertastencil/AllertaStencil-Regular.ttf', 'Allerta Stencil'),
    ('mono', 'Caddy Mono', 'rubikmonoone/RubikMonoOne-Regular.ttf', 'Rubik Mono One'),
]
CHARS = ''.join(chr(c) for c in [*range(32, 127), *range(160, 256), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x20ac])

class OutlinePen(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.commands = []
    def point(self, op, *points):
        self.commands.append([op, *[round(v, 4) for p in points for v in p]])
    def _moveTo(self, p): self.point('M', p)
    def _lineTo(self, p): self.point('L', p)
    def _qCurveToOne(self, a, b): self.point('Q', a, b)
    def _curveToOne(self, a, b, c): self.point('C', a, b, c)
    def _closePath(self): self.commands.append(['Z'])
    def _endPath(self): raise ValueError('Open font contour is unsupported')

def kerning(font, cmap):
    result = {}
    legacy = font.get('kern')
    if legacy:
        for left in cmap:
            for right in cmap:
                value = sum(t.kernTable.get((cmap[left], cmap[right]), 0) for t in legacy.kernTables if t.version == 0 and t.coverage & 1)
                if value: result[left + right] = value
        return result
    if 'GPOS' not in font: return result
    gpos = font['GPOS'].table
    indices = {i for f in gpos.FeatureList.FeatureRecord if f.FeatureTag == 'kern' for i in f.Feature.LookupListIndex}
    tables = []
    for index in sorted(indices):
        lookup = gpos.LookupList.Lookup[index]
        for sub in lookup.SubTable:
            kind = lookup.LookupType
            if kind == 9: kind, sub = sub.ExtensionLookupType, sub.ExtSubTable
            if kind == 2: tables.append((sub, {g:i for i,g in enumerate(sub.Coverage.glyphs)}))
    for left, gl in cmap.items():
        for right, gr in cmap.items():
            value = 0
            for sub, coverage in tables:
                if gl not in coverage: continue
                if sub.Format == 1:
                    records = sub.PairSet[coverage[gl]].PairValueRecord
                    record = next((r for r in records if r.SecondGlyph == gr), None)
                else:
                    c1, c2 = sub.ClassDef1.classDefs.get(gl, 0), sub.ClassDef2.classDefs.get(gr, 0)
                    record = sub.Class1Record[c1].Class2Record[c2]
                if record and record.Value1: value += getattr(record.Value1, 'XAdvance', 0) or 0
            if value: result[left + right] = value
    return result

output = ROOT / 'vendor/fonts/outlines'
output.mkdir(exist_ok=True)
catalog = []
for id, label, source, original in FACES:
    font = TTFont(ROOT / 'vendor/fonts' / source)
    glyph_set = font.getGlyphSet()
    cmap = {c: font.getBestCmap()[ord(c)] for c in CHARS if ord(c) in font.getBestCmap()}
    glyphs = {}
    for char, name in cmap.items():
        pen = OutlinePen(glyph_set)
        glyph_set[name].draw(pen)
        glyphs[char] = {'advance': font['hmtx'][name][0], 'path': pen.commands}
    pen = BoundsPen(glyph_set)
    glyph_set[cmap['H']].draw(pen)
    data = {'id': id, 'label': label, 'sourceName': original, 'license': '../' + source.split('/')[0] + '/OFL.txt', 'capHeight': pen.bounds[3] - pen.bounds[1], 'unitsPerEm': font['head'].unitsPerEm, 'glyphs': glyphs, 'kern': kerning(font, cmap)}
    (output / (id + '.js')).write_text('// Converted outline font, SIL OFL 1.1. See ../NOTICES.md and upstream OFL.txt.\nexport default ' + json.dumps(data, ensure_ascii=True, separators=(',', ':')) + ';\n', encoding='utf-8')
    catalog.append({'id': id, 'label': label, 'sourceName': original})
    print(f'{label}: {len(glyphs)} glyphs, {len(data["kern"])} kerning pairs', flush=True)
(ROOT / 'studio/font-catalog.js').write_text('// Metadata for the locally bundled OFL outline fonts.\nexport const FONTS = Object.freeze(' + json.dumps(catalog, indent=2) + ');\nexport const FONT_BY_ID = Object.fromEntries(FONTS.map(f => [f.id, f]));\n', encoding='utf-8')
imports = '\n'.join(f"import font{i} from '../vendor/fonts/outlines/{f['id']}.js';" for i,f in enumerate(catalog))
(ROOT / 'studio/font-data.js').write_text(imports + '\nexport const FONT_DATA = Object.fromEntries([' + ','.join(f'font{i}' for i in range(len(catalog))) + '].map(f => [f.id, f]));\n', encoding='utf-8')
