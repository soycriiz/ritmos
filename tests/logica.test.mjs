import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  iso,
  parseISO,
  diasEntre,
  sumarDias,
  estado,
  tocanExacto,
  avisosDeFecha,
  formatoFechaCorta
} from '../www/src/logica.js';

const r = (extra) => ({
  id: 'x',
  titulo: 'Bailar',
  cada: 4,
  grupo: 'cuidarme',
  archivado: false,
  ...extra
});

test('iso y parseISO no se corren de día', () => {
  assert.equal(iso(new Date(2026, 10, 30)), '2026-11-30');
  const d = parseISO('2026-11-30');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 10);
  assert.equal(d.getDate(), 30);
});

test('diasEntre cuenta días de calendario', () => {
  assert.equal(diasEntre('2026-11-26', '2026-11-30'), 4);
  assert.equal(diasEntre('2026-11-30', '2026-11-30'), 0);
  assert.equal(diasEntre('2026-11-30', '2026-11-26'), -4);
});

test('sumarDias cruza fin de mes y de año', () => {
  assert.equal(sumarDias('2026-11-28', 4), '2026-12-02');
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
});

test('estado: sin fecha', () => {
  assert.equal(estado(r({ ultima: null }), '2026-11-30').clave, 'sin-registro');
});

test('estado: al día, mañana, hoy y te toca', () => {
  assert.equal(estado(r({ ultima: '2026-11-29' }), '2026-11-30').clave, 'al-dia'); // faltan 3
  assert.equal(estado(r({ ultima: '2026-11-27' }), '2026-11-30').clave, 'casi'); // faltan 1
  const hoy = estado(r({ ultima: '2026-11-26' }), '2026-11-30');
  assert.equal(hoy.clave, 'toca');
  assert.equal(hoy.chip, 'hoy');
  assert.equal(hoy.detalle, 'hace 4 días');
});

test('estado: atrasado no es rojo, es "te toca"', () => {
  const e = estado(r({ ultima: '2026-11-20' }), '2026-11-30');
  assert.equal(e.clave, 'toca');
  assert.equal(e.chip, 'te toca');
  assert.equal(e.detalle, 'hace 10 días');
});

test('tocanExacto solo trae los que cumplen ese día', () => {
  const ritmos = [
    r({ id: 'a', ultima: '2026-11-26' }), // cumple 30
    r({ id: 'b', ultima: '2026-11-27' }), // cumple 1 dic
    r({ id: 'c', ultima: null }),
    r({ id: 'd', ultima: '2026-11-20' }), // atrasado, no se repite
    r({ id: 'e', ultima: '2026-11-26', archivado: true })
  ];
  assert.deepEqual(
    tocanExacto(ritmos, '2026-11-30').map((x) => x.id),
    ['a']
  );
});

test('avisosDeFecha respeta grupos y estado activo', () => {
  const datos = {
    ritmos: [r({ id: 'a', ultima: '2026-11-26', grupo: 'casa' })],
    ajustes: {
      avisos: [
        { id: 'casa', activo: true, hora: '18:00', nombre: 'Casa', grupos: ['casa'] },
        { id: 'dia', activo: true, hora: '20:30', nombre: 'Día', grupos: ['cuidarme'] },
        { id: 'off', activo: false, hora: '09:00', nombre: 'Off', grupos: ['casa'] }
      ]
    }
  };
  const salida = avisosDeFecha(datos, '2026-11-30');
  assert.equal(salida.length, 1);
  assert.equal(salida[0].aviso.id, 'casa');
  assert.equal(salida[0].items[0].id, 'a');
});

test('formatoFechaCorta no deja puntos raros', () => {
  assert.equal(formatoFechaCorta('2026-11-26').includes('.'), false);
});
