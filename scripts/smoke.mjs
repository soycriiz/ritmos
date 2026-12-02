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

await import('../www/src/app.js');

const $ = (s) => document.querySelector(s);
const espera = (ms = 40) => new Promise((r) => setTimeout(r, ms));

console.log('titulo:', $('h1')?.textContent);
console.log('fecha:', $('.kicker')?.textContent);
console.log('tarjetas:', document.querySelectorAll('.card').length);
console.log('nav items:', document.querySelectorAll('.nav__item').length);
console.log('bienvenida:', Boolean($('.bienvenida')));

const antes = JSON.parse(localStorage.getItem('ritmos.v1'));
const primero = antes.ritmos.find((r) => r.ultima);
$(`[data-action="hecho"][data-id="${primero.id}"]`).click();
await espera(60);
const despues = JSON.parse(localStorage.getItem('ritmos.v1'));
const r = despues.ritmos.find((x) => x.id === primero.id);
console.log('marcado hoy:', r.ultima === new Date().toISOString().slice(0, 10) || r.ultima);
console.log('toast:', document.getElementById('toast').className, document.getElementById('toast').textContent.trim());

$('.nav__add').click();
await espera(60);
console.log('sheet:', !document.getElementById('sheet').hidden, Boolean($('#sheet form')));
console.log('campos:', document.querySelectorAll('#sheet input, #sheet select').length);

$('[data-action="cerrar"]').click();
await espera(260);
console.log('sheet cerrado:', document.getElementById('sheet').hidden);

document.querySelector('[data-action="tab"][data-tab="todos"]').click();
await espera(40);
console.log('vista ritmos:', $('h1')?.textContent, 'filas:', document.querySelectorAll('.fila').length);
console.log('OK');
