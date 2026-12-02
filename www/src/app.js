import { cargar, guardar, nuevoId, borrarTodo } from './store.js';
import {
  GRUPOS,
  ORDEN_GRUPOS,
  estado,
  hoyISO,
  formatoFechaLarga,
  formatoFechaCorta
} from './logica.js';
import { programarAvisos, pedirPermiso, probarAviso, diagnostico, abrirAjusteAlarmas, exportarJSON, esNativo } from './nativo.js';

let datos = cargar();
const VERSION = '1.0.2';
let vista = 'hoy';
let sheet = null;
let deshacer = null;
let timerToast = null;
let diaActual = hoyISO();

const app = document.getElementById('app');
const sheetEl = document.getElementById('sheet');
const toastEl = document.getElementById('toast');

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);

const ICONOS = {
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>',
  todos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  ajustes:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 7h14M5 17h14"/><circle cx="9" cy="7" r="2.2" fill="var(--bg)"/><circle cx="15" cy="17" r="2.2" fill="var(--bg)"/></svg>'
};

function render() {
  const cuerpo =
    vista === 'hoy' ? vistaHoy() : vista === 'todos' ? vistaTodos() : vistaAjustes();
  app.innerHTML = `<div class="wrap">${cuerpo}</div>${nav()}`;
  if (vista === 'ajustes') {
    setTimeout(() => {
      if (document.getElementById('diag')) diagnostico().then(pintarDiagnostico);
    }, 30);
  }
}

function nav() {
  const item = (id, label) =>
    `<button class="nav__item ${vista === id ? 'is-on' : ''}" data-action="tab" data-tab="${id}">
      <span class="nav__ico">${ICONOS[id]}</span><span>${label}</span>
    </button>`;
  return `<nav class="nav">
    ${item('hoy', 'Hoy')}
    ${item('todos', 'Ritmos')}
    <button class="nav__add" data-action="nuevo" aria-label="Agregar ritmo"><span>+</span></button>
    ${item('ajustes', 'Ajustes')}
  </nav>`;
}

// ---------- Hoy ----------

function vistaHoy() {
  const hoy = hoyISO();
  const activos = datos.ritmos.filter((r) => !r.archivado);
  const con = activos.map((r) => ({ r, e: estado(r, hoy) }));
  const tocan = con.filter((x) => x.e.clave === 'toca').sort((a, b) => b.e.dias - a.e.dias);
  const proximos = con
    .filter((x) => x.e.clave === 'casi' || x.e.clave === 'al-dia')
    .sort((a, b) => (a.e.faltan ?? 99) - (b.e.faltan ?? 99));
  const tope = Number(datos.ajustes.tope) || 5;
  const vis = tocan.slice(0, tope);
  const resto = tocan.length - vis.length;

  return `
    <header class="head">
      <p class="kicker">${esc(formatoFechaLarga())}</p>
      <h1>Qué toca hoy</h1>
    </header>
    ${datos.ajustes.bienvenida ? banner() : ''}
    ${
      vis.length
        ? `<section class="lista">${vis.map(card).join('')}</section>`
        : vacio(activos.length)
    }
    ${resto > 0 ? `<button class="mas" data-action="tab" data-tab="todos">y ${resto} más</button>` : ''}
    ${
      proximos.length
        ? `<section class="despues"><h2>Después</h2>${proximos
            .slice(0, 3)
            .map(filaMini)
            .join('')}</section>`
        : ''
    }
  `;
}

function banner() {
  return `<div class="bienvenida">
    <p>Estos son los ritmos que teníamos. Ajusta la última vez o el intervalo de los que quieras — y borra los que no vayan.</p>
    <button data-action="bienvenida">Entendido</button>
  </div>`;
}

function vacio(cantidad) {
  if (!cantidad) {
    return `<div class="vacio">
      <div class="vacio__marca"></div>
      <p>Todavía no hay ritmos.</p>
      <span>Agrega el primero y la app empieza a contar.</span>
      <button class="btn btn--primario" data-action="nuevo">Agregar un ritmo</button>
    </div>`;
  }
  return `<div class="vacio">
    <div class="vacio__marca"></div>
    <p>Nada te toca hoy.</p>
    <span>Que sea un día tranquilo.</span>
  </div>`;
}

function card({ r, e }) {
  const cad = r.cada === 1 ? 'cada día' : `cada ${r.cada} días`;
  const meta = e.clave === 'toca' ? `${e.detalle} · ${cad}` : `${e.chip} · ${cad}`;
  return `<article class="card ${e.clave === 'toca' ? 'card--toca' : ''}">
    <button class="card__btn" data-action="abrir" data-id="${r.id}">
      <span class="emoji">${esc(r.emoji || '•')}</span>
      <span class="card__txt">
        <span class="card__titulo">${esc(r.titulo)}</span>
        <span class="card__meta">${esc(meta)}</span>
      </span>
    </button>
    <button class="btn-hecho" data-action="hecho" data-id="${r.id}">Lo hice</button>
  </article>`;
}

function filaMini({ r, e }) {
  return `<button class="fila-mini" data-action="abrir" data-id="${r.id}">
    <span class="fila-mini__titulo">${esc(r.emoji || '•')} &nbsp;${esc(r.titulo)}</span>
    <span class="fila-mini__chip">${esc(e.chip)}</span>
  </button>`;
}

// ---------- Todos ----------

function vistaTodos() {
  const activos = datos.ritmos.filter((r) => !r.archivado);
  const enPausa = datos.ritmos.filter((r) => r.archivado);
  const grupos = ORDEN_GRUPOS.filter((g) => activos.some((r) => r.grupo === g));

  const seccion = (g) => `
    <section class="bloque">
      <h2>${GRUPOS[g]}</h2>
      ${activos
        .filter((r) => r.grupo === g)
        .sort((a, b) => (estado(a).faltan ?? 99) - (estado(b).faltan ?? 99))
        .map(fila)
        .join('')}
    </section>`;

  return `
    <header class="head"><p class="kicker">Lo que estás cuidando</p><h1>Ritmos</h1></header>
    ${grupos.map(seccion).join('')}
    ${
      enPausa.length
        ? `<section class="bloque"><h2>En pausa</h2>${enPausa.map(fila).join('')}</section>`
        : ''
    }
    <button class="btn btn--primario btn--ancho" data-action="nuevo">Agregar un ritmo</button>
  `;
}

function fila(r) {
  const e = estado(r);
  return `<button class="fila" data-action="abrir" data-id="${r.id}">
    <span class="emoji emoji--sm">${esc(r.emoji || '•')}</span>
    <span class="fila__txt">
      <span class="fila__titulo">${esc(r.titulo)}</span>
      <span class="fila__meta">${e.detalle} · cada ${r.cada} ${r.cada === 1 ? 'día' : 'días'}</span>
    </span>
    <span class="chip chip--${e.clave}">${esc(e.chip)}</span>
  </button>`;
}

// ---------- Ajustes ----------

function vistaAjustes() {
  const avisos = datos.ajustes.avisos || [];
  return `
    <header class="head"><p class="kicker">Ritmos</p><h1>Ajustes</h1></header>

    <section class="bloque">
      <h2>Avisos</h2>
      <p class="nota">Dos al día, y solo si ese día hay algo que toca.</p>
      ${avisos
        .map(
          (a, i) => `<div class="fila-aviso">
        <label class="switch">
          <input type="checkbox" data-action="aviso-activo" data-i="${i}" ${a.activo ? 'checked' : ''}>
          <span class="switch__pista"></span>
        </label>
        <span class="fila-aviso__nombre">${esc(a.nombre)}</span>
        <input class="hora" type="time" data-action="aviso-hora" data-i="${i}" value="${esc(a.hora)}">
      </div>`
        )
        .join('')}
      <button class="btn btn--fantasma" data-action="permiso">Permitir notificaciones</button>
      <button class="btn btn--fantasma" data-action="probar">Probar un aviso (15 s)</button>
      <button class="btn btn--fantasma" data-action="alarmas">Abrir alarmas y recordatorios</button>
      <p class="nota">Si el aviso no llega, revisa en el sistema: Ajustes → Apps → Ritmos → Notificaciones y alarmas.</p>
      <p id="resultado" class="resultado"></p>
      <div id="diag" class="diag"><p class="nota">Revisando…</p></div>
    </section>

    <section class="bloque">
      <h2>Datos</h2>
      <button class="fila-boton" data-action="exportar"><span>Exportar respaldo</span><span class="flecha">↓</span></button>
      <label class="fila-boton"><span>Importar respaldo</span><span class="flecha">↑</span>
        <input type="file" accept="application/json,.json" data-action="importar" hidden>
      </label>
      <button class="fila-boton fila-boton--peligro" data-action="borrar-todo"><span>Borrar todo</span></button>
    </section>

    <p class="nota nota--pie">Tus datos viven en este teléfono.<br>Sin cuenta, sin internet, sin publicidad.</p>
    <p class="version">Ritmos ${VERSION}</p>
  `;
}

// ---------- Hoja de edición ----------

function abrirSheet(tipo, id) {
  sheet = { tipo, id: id || null };
  renderSheet();
  sheetEl.hidden = false;
  requestAnimationFrame(() => sheetEl.classList.add('abierto'));
  document.body.style.overflow = 'hidden';
}

function cerrarSheet() {
  sheetEl.classList.remove('abierto');
  document.body.style.overflow = '';
  setTimeout(() => {
    sheetEl.hidden = true;
    sheetEl.innerHTML = '';
    sheet = null;
  }, 200);
}

function renderSheet() {
  const r = sheet && sheet.tipo === 'editar' ? datos.ritmos.find((x) => x.id === sheet.id) : null;
  const opciones = ORDEN_GRUPOS.map(
    (g) => `<option value="${g}" ${r && r.grupo === g ? 'selected' : ''}>${GRUPOS[g]}</option>`
  ).join('');
  const hist =
    r && r.historial && r.historial.length
      ? `<div class="historial"><h3>Últimas veces</h3><ul>${r.historial
          .slice(0, 8)
          .map((f) => `<li>${esc(formatoFechaCorta(f))}</li>`)
          .join('')}</ul></div>`
      : '';

  sheetEl.innerHTML = `<div class="sheet__fondo" data-action="cerrar"></div>
    <div class="sheet__panel" role="dialog" aria-modal="true" aria-label="${r ? 'Editar ritmo' : 'Nuevo ritmo'}">
      <div class="sheet__head">
        <h2>${r ? 'Editar ritmo' : 'Nuevo ritmo'}</h2>
        <button class="cerrar" data-action="cerrar" aria-label="Cerrar">×</button>
      </div>
      <form data-form="ritmo">
        <label class="campo"><span>Nombre</span>
          <input name="titulo" required maxlength="40" autocomplete="off" placeholder="Regar plantas" value="${esc(r ? r.titulo : '')}">
        </label>
        <div class="fila-campos">
          <label class="campo campo--emoji"><span>Emoji</span>
            <input name="emoji" maxlength="3" placeholder="🌿" value="${esc(r ? r.emoji : '')}">
          </label>
          <label class="campo"><span>Cada</span>
            <input name="cada" type="number" min="1" max="120" inputmode="numeric" required value="${r ? r.cada : 4}">
          </label>
        </div>
        <label class="campo"><span>Grupo</span><select name="grupo">${opciones}</select></label>
        <label class="campo"><span>Última vez</span>
          <input name="ultima" type="date" value="${r && r.ultima ? r.ultima : ''}">
        </label>
        <p class="nota">Deja la fecha vacía si nunca lo has hecho.</p>
        <div class="acciones">
          <button class="btn btn--primario" type="submit">Guardar</button>
          ${r ? `<button class="btn" type="button" data-action="hecho" data-id="${r.id}">Lo hice hoy</button>` : ''}
        </div>
        ${
          r
            ? `<button class="btn btn--fantasma" type="button" data-action="${r.archivado ? 'reactivar' : 'soltar'}" data-id="${r.id}">
                ${r.archivado ? 'Reactivar' : 'Soltar por ahora'}
              </button>
              <button class="btn btn--peligro" type="button" data-action="borrar" data-id="${r.id}">Eliminar</button>`
            : ''
        }
      </form>
      ${hist}
    </div>`;
}

// ---------- Acciones ----------

function marcarHecho(id) {
  const r = datos.ritmos.find((x) => x.id === id);
  if (!r) return;
  const prev = {
    ultima: r.ultima,
    historial: [...(r.historial || [])],
    archivado: Boolean(r.archivado)
  };
  const hoy = hoyISO();
  if (r.ultima !== hoy) r.historial = [hoy, ...(r.historial || [])].slice(0, 300);
  r.ultima = hoy;
  deshacer = { id, prev };
  guardar(datos);
  if (sheet) cerrarSheet();
  render();
  programarAvisos(datos);
  toast('Anotado', true);
}

function deshacerCambio() {
  if (!deshacer) return;
  const r = datos.ritmos.find((x) => x.id === deshacer.id);
  if (r) Object.assign(r, deshacer.prev);
  deshacer = null;
  guardar(datos);
  render();
  programarAvisos(datos);
  ocultarToast();
}

function soltar(id) {
  const r = datos.ritmos.find((x) => x.id === id);
  if (!r) return;
  r.archivado = true;
  if (sheet) cerrarSheet();
  guardar(datos);
  render();
  programarAvisos(datos);
  toast('Guardado en pausa', false);
}

function reactivar(id) {
  const r = datos.ritmos.find((x) => x.id === id);
  if (!r) return;
  r.archivado = false;
  if (sheet) cerrarSheet();
  guardar(datos);
  render();
  programarAvisos(datos);
}

function borrar(id) {
  const r = datos.ritmos.find((x) => x.id === id);
  if (!r) return;
  if (!confirm(`¿Eliminar «${r.titulo}»?`)) return;
  datos.ritmos = datos.ritmos.filter((x) => x.id !== id);
  if (sheet) cerrarSheet();
  guardar(datos);
  render();
  programarAvisos(datos);
}

function guardarForm(f) {
  const fd = new FormData(f);
  const titulo = String(fd.get('titulo') || '').trim();
  if (!titulo) return;
  const cada = Math.max(1, Math.min(120, parseInt(fd.get('cada'), 10) || 1));
  const emoji = String(fd.get('emoji') || '').trim() || '•';
  const grupo = String(fd.get('grupo') || 'cuidarme');
  const ultima = String(fd.get('ultima') || '') || null;

  if (sheet && sheet.tipo === 'editar') {
    const r = datos.ritmos.find((x) => x.id === sheet.id);
    if (r) Object.assign(r, { titulo, cada, emoji, grupo, ultima });
  } else {
    datos.ritmos.push({
      id: nuevoId(),
      titulo,
      emoji,
      cada,
      grupo,
      ultima,
      historial: []
    });
    datos.ajustes.bienvenida = false;
  }
  cerrarSheet();
  guardar(datos);
  render();
  programarAvisos(datos);
  toast('Guardado', false);
}

function importar(texto) {
  try {
    const d = JSON.parse(texto);
    if (!d || !Array.isArray(d.ritmos)) throw new Error('formato');
    if (!confirm(`¿Reemplazar tus datos por ${d.ritmos.length} ritmos del respaldo?`)) return;
    datos = d;
    datos.ajustes = Object.assign({ tope: 5, bienvenida: false, avisos: [] }, datos.ajustes || {});
    guardar(datos);
    render();
    programarAvisos(datos);
    toast('Respaldo importado', false);
    resultado('Respaldo importado');
  } catch {
    toast('Ese archivo no es un respaldo de Ritmos', false);
  }
}

// ---------- Toast ----------

function toast(texto, conDeshacer) {
  toastEl.innerHTML = `<span>${esc(texto)}</span>${
    conDeshacer ? '<button data-action="deshacer">Deshacer</button>' : ''
  }`;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add('visible'));
  clearTimeout(timerToast);
  timerToast = setTimeout(ocultarToast, 6000);
}

function ocultarToast() {
  toastEl.classList.remove('visible');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => {
    toastEl.hidden = true;
    toastEl.innerHTML = '';
  }, 200);
}

// ---------- Diagnóstico ----------

function pintarDiagnostico(r) {
  const el = document.getElementById('diag');
  if (!el) return;
  if (!r) {
    el.innerHTML = '<p class="nota">No se pudo leer el estado.</p>';
    return;
  }
  const fila = (k, v) => `<div class="diag__fila"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  const hora = (iso) => {
    try {
      return new Intl.DateTimeFormat('es-CL', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return String(iso);
    }
  };
  el.innerHTML = [
    fila('Versión', VERSION),
    fila('Puente', r.puente ? `sí · ${r.plataforma}` : 'sin puente'),
    fila('Notificaciones', r.permiso === 'granted' ? 'permitidas' : r.permiso || '?'),
    fila('Alarmas exactas', r.exactas === 'granted' ? 'permitidas' : r.exactas || '?'),
    fila('Canal', r.canal === null ? 'todavía no existe' : `importancia ${r.canal}`),
    fila('Avisos en cola', String(r.pendientes)),
    r.proxima ? fila('Próximo', hora(r.proxima)) : '',
    r.error ? fila('Error', r.error) : ''
  ].join('');
}

function resultado(texto) {
  const el = document.getElementById('resultado');
  if (el) el.textContent = texto;
}

// ---------- Eventos ----------

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const accion = el.dataset.action;
  const id = el.dataset.id;

  if (accion === 'tab') {
    vista = el.dataset.tab;
    render();
    window.scrollTo({ top: 0 });
  } else if (accion === 'nuevo') {
    abrirSheet('nuevo');
  } else if (accion === 'abrir') {
    abrirSheet('editar', id);
  } else if (accion === 'hecho') {
    e.preventDefault();
    marcarHecho(id);
  } else if (accion === 'cerrar') {
    cerrarSheet();
  } else if (accion === 'borrar') {
    borrar(id);
  } else if (accion === 'soltar') {
    soltar(id);
  } else if (accion === 'reactivar') {
    reactivar(id);
  } else if (accion === 'deshacer') {
    deshacerCambio();
  } else if (accion === 'bienvenida') {
    datos.ajustes.bienvenida = false;
    guardar(datos);
    render();
  } else if (accion === 'exportar') {
    exportarJSON(`ritmos-${hoyISO()}.json`, JSON.stringify(datos, null, 2))
      .then(() => resultado('Respaldo listo para guardar o compartir'))
      .catch(() => resultado('No se pudo exportar el respaldo'));
  } else if (accion === 'permiso') {
    pedirPermiso().then((ok) => {
      if (ok) programarAvisos(datos);
      resultado(ok ? 'Notificaciones activadas' : 'El sistema sigue bloqueando las notificaciones');
      toast(ok ? 'Notificaciones activadas' : 'Revisa los permisos del sistema', false);
    });
  } else if (accion === 'probar') {
    probarAviso().then((r) => {
      if (r.ok) {
        resultado(`Aviso programado a 15 s · ${r.enCola} en cola`);
        toast(`Aviso en 15 s · ${r.enCola} en cola`, false);
      } else if (r.necesitaAlarmas) {
        resultado('Falta permitir «Alarmas y recordatorios». Te abro el ajuste.');
        abrirAjusteAlarmas();
      } else {
        resultado(`No se pudo: ${r.error}`);
        toast(`No se pudo: ${r.error}`, false);
      }
    });
  } else if (accion === 'alarmas') {
    abrirAjusteAlarmas().then((estado) => {
      const texto =
        estado === 'granted' ? 'Alarmas exactas activadas' : 'Alarmas exactas: ' + (estado || 'no disponible');
      resultado(texto);
      toast(texto, false);
    });
  } else if (accion === 'borrar-todo') {
    if (!confirm('¿Borrar todos los ritmos? Esto no se puede deshacer.')) return;
    datos = {
      version: 1,
      ritmos: [],
      ajustes: { tope: 5, bienvenida: false, avisos: datos.ajustes.avisos || [] }
    };
    borrarTodo();
    guardar(datos);
    render();
    programarAvisos(datos);
    toast('Todo borrado', false);
    resultado('Datos borrados');
  }
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form="ritmo"]');
  if (!f) return;
  e.preventDefault();
  guardarForm(f);
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.action === 'aviso-hora') {
    datos.ajustes.avisos[Number(t.dataset.i)].hora = t.value;
    guardar(datos);
    programarAvisos(datos);
  } else if (t.dataset.action === 'aviso-activo') {
    datos.ajustes.avisos[Number(t.dataset.i)].activo = t.checked;
    guardar(datos);
    programarAvisos(datos);
  } else if (t.dataset.action === 'importar') {
    const f = t.files && t.files[0];
    if (f) importar(await f.text());
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const hoy = hoyISO();
  if (hoy !== diaActual) {
    diaActual = hoy;
    render();
  }
  programarAvisos(datos);
});

// ---------- Inicio ----------

render();
if (esNativo()) {
  pedirPermiso().then((ok) => {
    if (ok) programarAvisos(datos);
  });
} else {
  programarAvisos(datos);
}
