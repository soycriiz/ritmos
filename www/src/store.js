import { hoyISO, sumarDias } from './logica.js';

const CLAVE = 'ritmos.v1';

function semillas() {
  const h = hoyISO();
  const menos = (n) => sumarDias(h, -n);
  return [
    { id: 'bailar', titulo: 'Bailar', emoji: '💃', cada: 4, grupo: 'cuidarme', ultima: menos(5), historial: [] },
    { id: 'ejercicio', titulo: 'Ejercicio', emoji: '🏃', cada: 4, grupo: 'cuidarme', ultima: menos(2), historial: [] },
    { id: 'gente', titulo: 'Ver gente', emoji: '☕', cada: 10, grupo: 'cuidarme', ultima: menos(12), historial: [] },
    { id: 'familia', titulo: 'Familia', emoji: '📞', cada: 10, grupo: 'cuidarme', ultima: menos(4), historial: [] },
    { id: 'salida', titulo: 'Planificar salida', emoji: '🗓️', cada: 7, grupo: 'hacer', ultima: menos(8), historial: [] },
    { id: 'arena', titulo: 'Cambiar arena', emoji: '🐈', cada: 7, grupo: 'casa', ultima: menos(6), historial: [] },
    { id: 'sabanas', titulo: 'Sábanas', emoji: '🛏️', cada: 14, grupo: 'casa', ultima: menos(9), historial: [] }
  ];
}

export function datosIniciales() {
  return {
    version: 1,
    ritmos: semillas(),
    ajustes: {
      tope: 5,
      bienvenida: true,
      avisos: [
        { id: 'casa', hora: '18:00', activo: true, nombre: 'Casa', grupos: ['casa'] },
        { id: 'dia', hora: '20:30', activo: true, nombre: 'Para cerrar el día', grupos: ['cuidarme', 'hacer'] }
      ]
    }
  };
}

export function cargar() {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.ritmos)) {
        d.ajustes = Object.assign({ tope: 5, bienvenida: false, avisos: [] }, d.ajustes || {});
        d.ritmos = d.ritmos.map((r) => ({
          historial: [],
          emoji: '•',
          grupo: 'cuidarme',
          ...r
        }));
        return d;
      }
    }
  } catch {
    // almacenamiento corrupto: se reemplaza por el inicio limpio
  }
  const d = datosIniciales();
  guardar(d);
  return d;
}

export function guardar(d) {
  localStorage.setItem(CLAVE, JSON.stringify(d));
}

export function nuevoId() {
  return 'r' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

export function borrarTodo() {
  localStorage.removeItem(CLAVE);
}
