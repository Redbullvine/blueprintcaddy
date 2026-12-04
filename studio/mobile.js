// Phone and tablet shell for the 3D Studio: bottom dock, sliding sheets,
// and keeping the layout sized to the visible screen (safe areas, rotation).

const body = document.body;
const topbar = document.querySelector('.topbar');
const sheets = ['tools', 'model', 'menu'];
const dock = document.querySelector('.mobile-dock');
const phone = matchMedia('(max-width: 600px)');
const compact = matchMedia('(max-width: 900px)');

export const isTouch = () => matchMedia('(pointer: coarse)').matches;

function measure() {
  document.documentElement.style.setProperty('--topbar-h', `${topbar.getBoundingClientRect().height}px`);
}

export function openSheet(name) {
  for (const sheet of sheets) body.classList.toggle(`sheet-${sheet}`, sheet === name);
  for (const button of dock.querySelectorAll('[data-sheet]')) button.setAttribute('aria-pressed', String(button.dataset.sheet === name));
}

export function closeSheets() { openSheet(null); }

function current() { return sheets.find(sheet => body.classList.contains(`sheet-${sheet}`)) ?? null; }

for (const button of dock.querySelectorAll('[data-sheet]')) {
  button.addEventListener('click', () => openSheet(current() === button.dataset.sheet ? null : button.dataset.sheet));
}
dock.querySelector('.dock-export').addEventListener('click', () => { closeSheets(); document.getElementById('checkPrint').click(); });
for (const handle of document.querySelectorAll('.sheet-handle')) handle.addEventListener('click', closeSheets);

// Menu actions and dialogs close the menu sheet so the result is visible.
document.querySelector('.top-actions').addEventListener('click', event => { if (event.target.closest('button, a')) closeSheets(); });
document.addEventListener('toggle', event => { if (event.target.matches?.('dialog') && event.target.open && phone.matches) closeSheets(); }, true);
// Template, lettering and other launchers in the tools sheet open dialogs; close the sheet behind them.
for (const id of ['browseTemplates', 'openLettering', 'openAeroMini', 'openClassRing', 'emptyTemplates']) {
  document.getElementById(id)?.addEventListener('click', () => { if (phone.matches) closeSheets(); });
}
document.getElementById('emptyBox')?.addEventListener('click', () => { if (phone.matches) openSheet('tools'); });
document.getElementById('emptySketch')?.addEventListener('click', () => { if (phone.matches) openSheet('tools'); });

// Swipe a sheet down from its top edge to dismiss it.
for (const panel of document.querySelectorAll('.tool-panel, .properties-panel, .top-actions')) {
  let startY = null;
  panel.addEventListener('touchstart', event => { startY = panel.scrollTop <= 0 ? event.touches[0].clientY : null; }, { passive: true });
  panel.addEventListener('touchmove', event => { if (startY !== null && event.touches[0].clientY - startY > 70) { startY = null; closeSheets(); } }, { passive: true });
  panel.addEventListener('touchend', () => { startY = null; }, { passive: true });
}

// Selecting a part on a phone offers its properties without covering the canvas.
const partList = document.getElementById('partList');
new MutationObserver(() => {
  const count = partList.querySelectorAll('.part-row').length;
  const badge = dock.querySelector('.dock-count');
  badge.textContent = count ? String(count) : '';
}).observe(partList, { childList: true, subtree: true });

const reflow = () => { measure(); if (!compact.matches) closeSheets(); window.dispatchEvent(new Event('resize')); };
new ResizeObserver(measure).observe(topbar);
phone.addEventListener('change', reflow);
compact.addEventListener('change', reflow);
window.addEventListener('orientationchange', () => setTimeout(reflow, 250));
measure();

// Prevent iOS pinch zoom of the page chrome; the canvas handles its own gestures.
// (Double-tap zoom is disabled with touch-action: manipulation in mobile.css.)
document.addEventListener('gesturestart', event => event.preventDefault());

// On devices with a share sheet, say so on the export button.
if (isTouch() && navigator.canShare) document.getElementById('downloadSTL').textContent = 'Save or share STL';
