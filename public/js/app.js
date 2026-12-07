import { crearStore, esDemo } from './store.js';
import { CATEGORIAS, sexoDe, stats, ranking, ordenarMediciones, resumenTop } from './ranking.js';
import { categoriaDeEnlace } from './roles.js';
import { leerAngulo } from './ocr.js';
import { prepararMedicion, montarMedidor } from './medidor.js';
import { compas, grafico } from './chart.js';
import { angulo } from './medir.js';

const $ = s => document.querySelector(s);
const SEXOS = { M: 'Masculino', F: 'Femenino' };

// Los textos entran siempre como texto, nunca como HTML.
function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...hijos.filter(x => x !== null && x !== false));
  return e;
}

const numero = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const grados = n => (n === null ? '—' : `${numero.format(n)}°`);
const fechaLarga = f => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const fechaCorta = f => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const hoy = () => new Date().toLocaleDateString('sv-SE');

function mejora(n) {
  if (n === null) return h('span', { className: 'igual' }, '—');
  const clase = n > 0 ? 'sube' : n < 0 ? 'baja' : 'igual';
  return h('span', { className: clase }, `${n > 0 ? '+' : ''}${grados(n)}`);
}

function avatar(p) {
  if (p.foto) return h('img', { className: 'avatar', src: p.foto, alt: '' });
  const iniciales = p.nombre.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  return h('span', { className: 'avatar', 'aria-hidden': 'true' }, iniciales);
}

let store, porteros = [], admin = false, orden = 'actual', dejarDeEscuchar = null, fichaId = null, cargado = false;
const filtros = { categoria: '', equipo: '', sexo: '' };
const enlace = categoriaDeEnlace(location.search);   // ?c=IM
let miCategoria = null, vista = 'categoria', top = null, dejarTop = null, publicando = Promise.resolve(), firmaTop = null;

const podio = pos => (pos !== null && pos <= 3 ? `podio puesto-${pos}` : '');
const quien = p => h('span', { className: 'quien' },
  h('b', {}, p.nombre),
  h('small', {}, CATEGORIAS[p.categoria] ?? p.categoria));

// Fila del Top 5 global: sin ficha ni historial.
function filaTop({ pos, valor, ...p }) {
  return h('li', { className: podio(pos) }, h('div', { className: 'fila fila-top' },
    h('span', { className: 'pos' }, String(pos)),
    avatar(p),
    quien(p),
    h('span', { className: 'cifras' }, h('strong', {}, orden === 'actual' ? grados(valor) : mejora(valor)))));
}

function pintarTop() {
  const lista = top?.listas?.[orden] ?? [];
  $('#estado').textContent = top === undefined ? 'Cargando…'
    : lista.length === 0 ? 'Todavía no hay datos para este Top 5.' : '';
  $('#lista').replaceChildren(...lista.map(filaTop));
}

// El entrenador mantiene al dia el resumen que leen los porteros, con fotos reducidas.
async function miniatura(foto) {
  if (!foto) return '';
  const img = await createImageBitmap(await (await fetch(foto)).blob());
  const c = h('canvas', { width: 120, height: 120 });
  c.getContext('2d').drawImage(img, 0, 0, 120, 120);
  return c.toDataURL('image/jpeg', 0.8);
}

function publicarTop() {
  const listas = resumenTop(porteros);
  const firma = JSON.stringify(Object.values(listas).map(l =>
    l.map(f => [f.id, f.pos, f.nombre, f.categoria, f.valor, f.foto.length, f.foto.slice(-24)])));
  publicando = publicando.then(async () => {
    if (firma === firmaTop) return;
    for (const f of Object.values(listas).flat()) f.foto = await miniatura(f.foto);
    await store.publicarTop({ listas, firma });
    firmaTop = firma;
  }).catch(e => console.error('No se ha podido actualizar el Top 5', e));
}

// ---------- Ranking ----------
function pintar() {
  const verTop = !admin && vista === 'top';
  $('.filtros').hidden = verTop;
  if (verTop) return pintarTop();
  const equipos = [...new Set(porteros.map(p => p.equipo))].sort((a, b) => a.localeCompare(b, 'es'));
  if (cargado && filtros.equipo && !equipos.includes(filtros.equipo)) filtros.equipo = '';
  $('#f-equipo').replaceChildren(h('option', { value: '' }, 'Equipo'), ...equipos.map(e => h('option', { value: e }, e)));
  $('#f-equipo').value = filtros.equipo;
  $('#equipos').replaceChildren(...equipos.map(e => h('option', { value: e })));

  const filas = ranking(porteros, orden, filtros);
  $('#estado').textContent = !cargado ? 'Cargando…'
    : porteros.length === 0 ? (admin ? 'Todavía no hay porteros. Empieza con «Nuevo portero».' : 'Todavía no hay porteros en tu categoría.')
    : filas.length === 0 ? 'Ningún portero con estos filtros.' : '';
  $('#nueva-medicion').disabled = porteros.length === 0;

  $('#lista').replaceChildren(...filas.map(({ pos, portero, stats: s }) => {
    const cifras = orden === 'actual'
      ? [h('strong', {}, grados(s.actual)), mejora(s.mejoraAnterior)]
      : [h('strong', {}, mejora(orden === 'primera' ? s.mejoraPrimera : s.mejoraAnterior)),
        h('span', { className: 'igual' }, grados(s.actual))];
    return h('li', { className: podio(pos) }, h('button', { type: 'button', className: 'fila', onclick: () => abrirFicha(portero.id) },
      h('span', { className: 'pos' }, pos === null ? '—' : String(pos)),
      avatar(portero),
      quien(portero),
      s.actual === null ? h('span', { className: 'compas' }) : compas(s.actual),
      h('span', { className: 'cifras' }, ...cifras)));
  }));

  if ($('#ficha').open) pintarFicha();
}

// ---------- Ficha ----------
function abrirFicha(id) {
  fichaId = id;
  pintarFicha();
  $('#ficha').showModal();
  $('#ficha').scrollTop = 0;
}

function pintarFicha() {
  const p = porteros.find(x => x.id === fichaId);
  if (!p) return $('#ficha').close();
  const s = stats(p);
  const mediciones = ordenarMediciones(p.mediciones);
  const dato = (titulo, valor) => h('div', {}, h('small', {}, titulo), h('strong', {}, valor));

  const partes = [
    h('div', { className: 'ficha-cabecera' },
      avatar(p),
      h('div', {},
        h('h2', { id: 'ficha-nombre' }, p.nombre),
        h('p', {}, CATEGORIAS[p.categoria] ?? p.categoria),
        h('p', {}, `Equipo: ${p.equipo}`)),
      h('button', { type: 'button', onclick: () => $('#ficha').close() }, 'Cerrar')),
    h('div', { className: 'resumen' },
      dato('Rango movimiento cadera', grados(s.actual)),
      dato('Mejora desde el inicio', mejora(s.mejoraPrimera)),
      dato('Mejora última medición', mejora(s.mejoraAnterior))),
    mediciones.length ? grafico(mediciones, grados, fechaCorta) : h('p', { className: 'estado' }, 'Sin mediciones todavía.'),
    mediciones.length > 0 && h('h3', {}, 'Historial'),
    h('ol', { className: 'historial' }, ...[...mediciones].reverse().map(m => h('li', {},
      h('time', { dateTime: m.fecha }, fechaLarga(m.fecha)),
      h('b', {}, grados(m.angulo)),
      admin && h('button', { type: 'button', onclick: () => abrirMedicion(p.id, m) }, 'Editar'),
      admin && h('button', { type: 'button', className: 'peligro', onclick: () => borrarMedicion(p, m) }, 'Borrar')))),
    admin && h('div', { className: 'botones' },
      h('button', { type: 'button', className: 'peligro', onclick: () => borrarPortero(p) }, 'Borrar portero'),
      h('button', { type: 'button', onclick: () => abrirPortero(p) }, 'Editar datos'),
      h('button', { type: 'button', className: 'primario', onclick: () => abrirMedicion(p.id) }, 'Añadir medición')),
  ];
  $('#ficha').replaceChildren(...partes.filter(Boolean));
}

const fallo = () => alert('No se ha podido guardar el cambio. Comprueba la conexión e inténtalo de nuevo.');

function borrarMedicion(p, m) {
  if (confirm(`¿Borrar la medición de ${grados(m.angulo)} del ${fechaLarga(m.fecha)} de ${p.nombre}?`)) {
    store.borrarMedicion(p.id, m.id).catch(fallo);
  }
}

function borrarPortero(p) {
  if (confirm(`¿Borrar a ${p.nombre} y todas sus mediciones? No se puede deshacer.`)) {
    store.borrarPortero(p.id).then(() => $('#ficha').close()).catch(fallo);
  }
}

// ---------- Formularios ----------
async function enviar(form, tarea) {
  const boton = form.querySelector('button.primario');
  const error = form.querySelector('.error');
  error.textContent = '';
  boton.disabled = true;
  try {
    await tarea();
    form.closest('dialog').close();
  } catch (e) {
    if (!e.visible) console.error(e);
    error.textContent = e.visible ? e.message : 'No se ha podido guardar. Comprueba la conexión e inténtalo de nuevo.';
  } finally {
    boton.disabled = false;
  }
}
const aviso = mensaje => Object.assign(new Error(mensaje), { visible: true });

let editandoPortero = null, fotoNueva = null;
function abrirPortero(p = null) {
  editandoPortero = p;
  fotoNueva = null;
  $('#form-portero').reset();
  $('#form-portero .error').textContent = '';
  $('#titulo-portero').textContent = p ? 'Editar portero' : 'Nuevo portero';
  $('#p-nombre').value = p?.nombre ?? '';
  $('#p-categoria').value = p?.categoria ?? '';
  $('#p-equipo').value = p?.equipo ?? '';
  $('#p-sexo').value = SEXOS[sexoDe(p?.categoria)] ?? '';
  $('#p-previa').hidden = !p?.foto;
  if (p?.foto) $('#p-previa').src = p.foto;
  $('#dlg-portero').showModal();
}

// Recorte cuadrado de 400 px, algo hacia arriba para no cortar la cara.
async function reducirFoto(archivo) {
  const img = await createImageBitmap(archivo);
  const lado = Math.min(img.width, img.height);
  const c = h('canvas', { width: 400, height: 400 });
  c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) * 0.2, lado, lado, 0, 0, 400, 400);
  return c.toDataURL('image/jpeg', 0.82);
}

let lecturaActual = 0;
let editandoMedicion = null;
function abrirMedicion(porteroId = '', m = null) {
  editandoMedicion = m;
  lecturaActual++;
  $('#form-medicion').reset();
  $('#form-medicion .error').textContent = '';
  $('#form-medicion button.primario').disabled = false;
  $('#titulo-medicion').textContent = m ? 'Editar medición' : 'Nueva medición';
  const lista = [...porteros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  $('#m-portero').replaceChildren(h('option', { value: '' }, 'Elige portero'),
    ...lista.map(p => h('option', { value: p.id }, `${p.nombre} (${p.categoria})`)));
  $('#m-portero').value = porteroId;
  $('#m-portero').disabled = !!m;
  $('#m-bloque-foto').hidden = !!m;
  $('#m-recorte').hidden = true;
  $('#m-medidor').hidden = true;
  $('#m-lectura').textContent = '';
  $('#m-angulo').value = m ? numero.format(m.angulo) : '';
  $('#m-fecha').value = m?.fecha ?? hoy();
  $('#dlg-medicion').showModal();
  $('#dlg-medicion').scrollTop = 0;
}

// Foto ya medida (recuadro azul): se lee la cifra. Foto sin medir: se abre el medidor.
async function leerFoto(archivo) {
  const turno = ++lecturaActual;
  const boton = $('#form-medicion button.primario');
  const estado = $('#m-lectura');
  boton.disabled = true;
  $('#m-angulo').value = '';
  $('#m-recorte').hidden = true;
  $('#m-medidor').hidden = true;
  estado.textContent = 'Analizando la foto…';

  let leido = null;
  try { leido = await leerAngulo(archivo); } catch (e) { console.error(e); }
  if (turno !== lecturaActual) return;
  if (leido?.angulo != null) {
    boton.disabled = false;
    $('#m-recorte').src = leido.recorte;
    $('#m-recorte').hidden = false;
    $('#m-angulo').value = numero.format(leido.angulo);
    estado.textContent = 'Comprueba que la cifra coincide antes de guardar.';
    return;
  }

  let medicion = null;
  try { medicion = await prepararMedicion(archivo); } catch (e) { console.error(e); }
  if (turno !== lecturaActual) return;
  boton.disabled = false;
  if (!medicion) {
    estado.textContent = 'No puedo abrir esa imagen. Prueba con un JPG o PNG, o escribe la cifra.';
    return;
  }
  const poner = grados => { $('#m-angulo').value = numero.format(grados); };
  const lienzo = $('#m-medidor');
  lienzo.hidden = false;
  montarMedidor(lienzo, medicion, poner);
  if (medicion.detectado) poner(angulo(...medicion.puntos));
  estado.textContent = !medicion.detectado
    ? 'No encuentro la máquina. Arrastra los tres puntos hasta los brazos y el centro.'
    : medicion.fiable
      ? 'Revisa las líneas sobre el borde inferior de los brazos y arrastra los puntos si hace falta.'
      : 'Medición poco segura: ajusta los puntos antes de guardar.';
}

// ---------- Arranque ----------
function conectarEventos() {
  for (const [v, t] of Object.entries(CATEGORIAS)) {
    $('#f-categoria').append(h('option', { value: v }, t));
    $('#p-categoria').append(h('option', { value: v }, t));
  }
  for (const boton of document.querySelectorAll('[data-orden]')) {
    boton.addEventListener('click', () => {
      orden = boton.dataset.orden;
      for (const b of document.querySelectorAll('[data-orden]')) b.setAttribute('aria-pressed', String(b === boton));
      pintar();
    });
  }
  for (const campo of ['categoria', 'equipo', 'sexo']) {
    $(`#f-${campo}`).addEventListener('change', e => { filtros[campo] = e.target.value; pintar(); });
  }
  for (const b of document.querySelectorAll('[data-cerrar]')) b.addEventListener('click', () => b.closest('dialog').close());
  $('#dlg-medicion').addEventListener('close', () => lecturaActual++);

  $('#nuevo-portero').addEventListener('click', () => abrirPortero());
  $('#nueva-medicion').addEventListener('click', () => abrirMedicion());
  $('#salir').addEventListener('click', () => store.salir());
  for (const boton of document.querySelectorAll('[data-vista]')) {
    boton.addEventListener('click', () => { ponerVista(boton.dataset.vista); pintar(); });
  }

  $('#cambiar-acceso').addEventListener('click', () => {
    const aAdmin = $('#form-admin').hidden;
    $('#form-admin').hidden = !aAdmin;
    $('#form-codigo').hidden = aAdmin || !enlace;
    $('#cambiar-acceso').textContent = aAdmin ? 'Soy portero' : 'Soy el entrenador';
    $('#error-acceso').textContent = '';
  });
  const entrar = async (accion, mensaje) => {
    $('#error-acceso').textContent = '';
    try { await accion(); } catch (e) {
      console.error(e);
      $('#error-acceso').textContent =
        e.code === 'auth/network-request-failed' ? 'Sin conexión. Inténtalo de nuevo.'
        : e.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.' : mensaje;
    }
  };
  $('#form-codigo').addEventListener('submit', e => {
    e.preventDefault();
    entrar(() => store.entrarCodigo(enlace, $('#codigo').value.trim()), 'Código incorrecto.');
  });
  $('#form-admin').addEventListener('submit', e => {
    e.preventDefault();
    entrar(() => store.entrarAdmin($('#email').value.trim(), $('#clave').value), 'Email o contraseña incorrectos.');
  });

  $('#p-categoria').addEventListener('change', e => { $('#p-sexo').value = SEXOS[sexoDe(e.target.value)] ?? ''; });
  // La camara usa su propio selector; despues se trata igual que una foto de la galeria.
  for (const b of document.querySelectorAll('[data-camara]')) {
    b.addEventListener('click', () => { const i = $(`#${b.dataset.camara}`); i.value = ''; i.click(); });
  }
  const ponerFoto = async e => {
    if (!e.target.files[0]) return;
    try {
      fotoNueva = await reducirFoto(e.target.files[0]);
      $('#p-previa').src = fotoNueva;
      $('#p-previa').hidden = false;
      $('#form-portero .error').textContent = '';
    } catch {
      $('#form-portero .error').textContent = 'No puedo abrir esa imagen. Prueba con un JPG o PNG.';
    }
  };
  for (const id of ['#p-foto', '#p-camara']) $(id).addEventListener('change', ponerFoto);
  $('#form-portero').addEventListener('submit', e => {
    e.preventDefault();
    enviar(e.target, () => {
      const nombre = $('#p-nombre').value.trim(), equipo = $('#p-equipo').value.trim();
      if (!nombre || !equipo) throw aviso('Escribe el nombre y el equipo.');
      return store.guardarPortero({
        id: editandoPortero?.id, nombre, equipo,
        categoria: $('#p-categoria').value, foto: fotoNueva ?? editandoPortero?.foto ?? '',
      });
    });
  });

  for (const id of ['#m-foto', '#m-camara']) {
    $(id).addEventListener('change', e => {
      if (!e.target.files[0]) return;
      if (id === '#m-camara') $('#m-foto').value = '';   // que no quede el nombre de otra foto
      leerFoto(e.target.files[0]);
    });
  }
  $('#form-medicion').addEventListener('submit', e => {
    e.preventDefault();
    enviar(e.target, () => {
      const texto = $('#m-angulo').value.trim().replace('°', '').replace(',', '.');
      const grados = Math.round(Number(texto) * 10) / 10;
      if (!texto || !(grados > 0 && grados <= 270)) throw aviso('El ángulo tiene que estar entre 0 y 270.');
      const nueva = { angulo: grados, fecha: $('#m-fecha').value };
      return store.guardarMedicion($('#m-portero').value, editandoMedicion ? { ...editandoMedicion, ...nueva } : nueva);
    });
  });
}

function ponerVista(nueva) {
  vista = nueva;
  for (const b of document.querySelectorAll('[data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === nueva));
}

// Pantalla de entrada: codigo si el enlace es de una categoria; si no, solo entrenadores.
function prepararAcceso() {
  $('#acceso-categoria').textContent = enlace ? CATEGORIAS[enlace] : 'Porteros: entrad con el enlace de vuestra categoría.';
  $('#form-codigo').hidden = !enlace;
  $('#form-admin').hidden = !!enlace;
  $('#cambiar-acceso').hidden = !enlace;
  $('#cambiar-acceso').textContent = 'Soy el entrenador';
}

function alCambiarSesion(sesion) {
  // abrir el enlace de otra categoria pide su codigo
  if (sesion && !sesion.admin && enlace && sesion.categoria !== enlace) return store.salir();
  dejarDeEscuchar?.();
  dejarTop?.();
  dejarDeEscuchar = dejarTop = null;
  porteros = [];
  cargado = false;
  admin = !!sesion?.admin;
  miCategoria = sesion?.categoria ?? null;
  top = undefined;
  firmaTop = null;
  ponerVista('categoria');
  $('.vistas').hidden = admin;
  $('#f-categoria').hidden = $('#f-sexo').hidden = !admin;
  filtros.categoria = filtros.equipo = filtros.sexo = '';
  $('#f-categoria').value = $('#f-sexo').value = '';
  $('#acceso').hidden = !!sesion;
  $('#app').hidden = !sesion;
  $('#acciones').hidden = !admin;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (!sesion) {
    $('#form-codigo').reset();
    $('#form-admin').reset();
    prepararAcceso();
    return;
  }
  pintar();
  const fallo = e => { console.error(e); $('#estado').textContent = 'No se pueden cargar los datos. Recarga la página.'; };
  // primero el resumen publicado, para no reescribirlo si no ha cambiado
  let escuchando = false;
  const escucharPorteros = () => {
    if (escuchando) return;
    escuchando = true;
    dejarDeEscuchar = store.escuchar(miCategoria,
      datos => { porteros = datos; cargado = true; pintar(); if (admin) publicarTop(); }, fallo);
  };
  dejarTop = store.escucharTop(doc => {
    top = doc;
    firmaTop = doc?.firma ?? firmaTop;
    if (admin) escucharPorteros();
    else if (vista === 'top') pintar();
  }, e => { console.error(e); top = null; if (admin) escucharPorteros(); });
  if (!admin) escucharPorteros();
}

conectarEventos();
if (esDemo) document.title = `[demo] ${document.title}`;
try {
  store = await crearStore();
  store.alCambiarSesion(alCambiarSesion);
} catch (e) {
  console.error(e);
  $('#acceso').hidden = false;
  $('#form-codigo').hidden = true;
  $('#form-admin').hidden = true;
  $('#cambiar-acceso').hidden = true;
  $('#error-acceso').textContent = e.message === 'sin-configurar'
    ? 'Falta conectar Firebase (ver README). Para probar la web sin él, añade ?demo a la dirección.'
    : 'No se puede conectar. Comprueba la conexión y recarga.';
}
