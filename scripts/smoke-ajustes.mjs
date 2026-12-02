import { JSDOM } from 'jsdom';

const dom = new JSDOM(
  `<!doctype html><html><body>
    <main id="app"></main>
    <div id="sheet" hidden></div>
    <div id="toast" hidden></div>
  </body></html>`,
  { url: 'http://localhost/', pretendToBeVisual: true }
);

const w = dom.window;
Object.assign(globalThis, {
  window: w,
  document: w.document,
  localStorage: w.localStorage,
  FormData: w.FormData,
  requestAnimationFrame: w.requestAnimationFrame.bind(w),
  confirm: () => true
});

const errores = [];
w.addEventListener('error', (e) => errores.push('window.error: ' + e.message));
process.on('unhandledRejection', (e) => errores.push('rejection: ' + (e?.message || e)));

await import('../www/src/app.js');

const $ = (s) => document.querySelector(s);
const espera = (ms = 80) => new Promise((r) => setTimeout(r, ms));

document.querySelector('[data-action="tab"][data-tab="ajustes"]').click();
await espera();

console.log('pantalla:', $('h1')?.textContent);
const acciones = [...document.querySelectorAll('#app [data-action]')].map(
  (el) => `${el.dataset.action}${el.dataset.i !== undefined ? ':' + el.dataset.i : ''} <${el.tagName.toLowerCase()}> "${(el.textContent || '').trim().slice(0, 30)}"`
);
console.log('acciones:', acciones.length);
for (const a of acciones) console.log(' -', a);

console.log('esNativo:', window.Capacitor?.isNativePlatform?.() ?? 'sin Capacitor');

// Clic en cada botón y ver qué pasa
for (const el of [...document.querySelectorAll('#app button[data-action]')]) {
  const antes = document.getElementById('toast').textContent;
  el.click();
  await espera(120);
  const despues = document.getElementById('toast').textContent;
  console.log(
    'click',
    el.dataset.action,
    '=> toast:',
    despues !== antes ? despues.trim().slice(0, 60) : '(sin cambio)'
  );
}

console.log('diag:', (document.getElementById('diag')?.textContent || '(vacío)').slice(0, 200));
console.log('errores:', errores.length ? errores : 'ninguno');
