import { FONT_BY_ID } from './font-catalog.js';

// Small, renderer-independent validation shared by project loading and geometry.
export function textConfig(input = {}) {
  if (!input || typeof input !== 'object') throw new Error('Invalid lettering settings.');
  if (typeof input.text !== 'string') throw new Error('Type some lettering first.');
  const text = input.text.replace(/\r\n?/g, '\n').normalize('NFC');
  if (!text.trim() || [...text].length > 120 || text.split('\n').length > 3) throw new Error('Use 1–120 characters on up to three lines.');
  const font = input.font ?? 'sans-bold';
  if (!Object.hasOwn(FONT_BY_ID, font)) throw new Error('Choose a bundled font.');
  const number = (key, fallback, min, max) => {
    const value = input[key] ?? fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${key} must be between ${min} and ${max}.`);
    return value;
  };
  const height = number('height', 12, 1, 150), depth = number('depth', 2, .2, 100), spacing = number('spacing', 0, -2, 20);
  const align = input.align ?? 'center', plane = input.plane ?? 'XY';
  if (!['left', 'center', 'right'].includes(align)) throw new Error('Choose left, center or right alignment.');
  if (!['XY', 'XZ', 'YZ'].includes(plane)) throw new Error('Choose a lettering plane.');
  return { text, font, height, depth, spacing, align, plane };
}
