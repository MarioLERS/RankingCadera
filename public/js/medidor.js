// Herramienta de tres puntos sobre la foto, con lupa. La foto no sale del dispositivo.
import { angulo, detectar, puntosDe } from './medir.js';

const AZUL = '#2f7bff';

// Carga la foto, intenta detectar la maquina y propone los tres puntos.
export async function prepararMedicion(archivo) {
  const bitmap = await createImageBitmap(archivo);
  const escala = 1536 / Math.min(bitmap.width, bitmap.height);
  const foto = document.createElement('canvas');
  foto.width = Math.round(bitmap.width * escala);
  foto.height = Math.round(bitmap.height * escala);
  const ctx = foto.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, foto.width, foto.height);
  const det = detectar(ctx.getImageData(0, 0, foto.width, foto.height).data, foto.width, foto.height);

  const W = foto.width, H = foto.height;
  const puntos = det ? puntosDe(det)
    : [{ x: W * 0.3, y: H * 0.7 }, { x: W * 0.5, y: H * 0.63 }, { x: W * 0.7, y: H * 0.7 }];

  // Encuadre: ampliado sobre la maquina si se ha encontrado; si no, la mitad inferior.
  let vista;
  if (det) {
    const ancho = Math.min(W, puntos[2].x - puntos[0].x + Math.min(W, H) * 0.08);
    const alto = ancho * 0.72;
    vista = { x: puntos[1].x - ancho / 2, y: puntos[1].y - alto * 0.42, ancho, alto };
  } else {
    vista = { x: 0, y: H * 0.35, ancho: W, alto: H * 0.55 };
  }
  vista.x = Math.max(0, Math.min(W - vista.ancho, vista.x));
  vista.y = Math.max(0, Math.min(H - vista.alto, vista.y));
  return { foto, puntos, vista, detectado: !!det, fiable: !!det?.fiable };
}

// Dibuja sobre `lienzo` y llama a alCambiar(grados) cada vez que se mueve un punto.
export function montarMedidor(lienzo, { foto, puntos, vista, detectado }, alCambiar) {
  const ganancia = detectado ? 0.5 : 1;   // con propuesta solo se retoca: movimiento mas fino
  const ctx = lienzo.getContext('2d');
  const densidad = Math.min(3, window.devicePixelRatio || 1);
  lienzo.width = Math.round(lienzo.clientWidth * densidad);
  lienzo.height = Math.round(lienzo.width * vista.alto / vista.ancho);
  const z = lienzo.width / vista.ancho;
  const pantalla = p => [(p.x - vista.x) * z, (p.y - vista.y) * z];
  let activo = null, anterior = null, elegido = 1;

  function trazos(c, aPantalla, grosor, radio) {
    const [a, v, b] = puntos.map(aPantalla);
    c.strokeStyle = AZUL;
    c.lineWidth = grosor;
    c.beginPath(); c.moveTo(...a); c.lineTo(...v); c.lineTo(...b); c.stroke();
    for (const [x, y] of [a, v, b]) {
      c.beginPath(); c.arc(x, y, radio, 0, Math.PI * 2);
      c.strokeStyle = '#fff'; c.lineWidth = grosor; c.stroke();
      c.strokeStyle = AZUL; c.lineWidth = 1; c.stroke();
    }
  }

  function lupa(p) {
    const r = lienzo.width * 0.2, aumento = z * 3;
    const [px] = pantalla(p);
    const cx = px < lienzo.width / 2 ? lienzo.width - r - 6 : r + 6, cy = r + 6;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#000'; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.drawImage(foto, p.x - r / aumento, p.y - r / aumento, 2 * r / aumento, 2 * r / aumento, cx - r, cy - r, 2 * r, 2 * r);
    // lineas finas y cruz, sin tapar el borde que se esta ajustando
    const aLupa = q => [cx + (q.x - p.x) * aumento, cy + (q.y - p.y) * aumento];
    ctx.strokeStyle = AZUL; ctx.lineWidth = densidad;
    ctx.beginPath(); ctx.moveTo(...aLupa(puntos[0])); ctx.lineTo(...aLupa(puntos[1])); ctx.lineTo(...aLupa(puntos[2])); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(cx + dx * 4 * densidad, cy + dy * 4 * densidad);
      ctx.lineTo(cx + dx * 14 * densidad, cy + dy * 14 * densidad);
    }
    ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * densidad; ctx.stroke();
  }

  function pintar() {
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(foto, vista.x, vista.y, vista.ancho, vista.alto, 0, 0, lienzo.width, lienzo.height);
    trazos(ctx, pantalla, 2 * densidad, 8 * densidad);
    if (activo !== null) lupa(puntos[activo]);
  }

  const mover = (i, dx, dy) => {
    puntos[i] = {
      x: Math.max(0, Math.min(foto.width, puntos[i].x + dx)),
      y: Math.max(0, Math.min(foto.height, puntos[i].y + dy)),
    };
    alCambiar(angulo(...puntos));
    pintar();
  };
  const posicion = e => {
    const caja = lienzo.getBoundingClientRect(), k = vista.ancho / caja.width;
    return { x: vista.x + (e.clientX - caja.left) * k, y: vista.y + (e.clientY - caja.top) * k, k };
  };

  // El punto mas cercano acompaña al dedo sin saltar debajo de el.
  lienzo.onpointerdown = e => {
    e.preventDefault();
    anterior = posicion(e);
    const distancia = p => Math.hypot(p.x - anterior.x, p.y - anterior.y);
    activo = [0, 1, 2].sort((i, j) => distancia(puntos[i]) - distancia(puntos[j]))[0];
    elegido = activo;
    lienzo.setPointerCapture(e.pointerId);
    pintar();
  };
  lienzo.onpointermove = e => {
    if (activo === null) return;
    const p = posicion(e);
    mover(activo, (p.x - anterior.x) * ganancia, (p.y - anterior.y) * ganancia);
    anterior = p;
  };
  lienzo.onpointerup = lienzo.onpointercancel = () => { activo = null; pintar(); };
  // Teclado: 1, 2, 3 eligen punto y las flechas lo ajustan.
  lienzo.onkeydown = e => {
    if (['1', '2', '3'].includes(e.key)) { elegido = Number(e.key) - 1; return; }
    const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!paso) return;
    e.preventDefault();
    mover(elegido, ...paso);
  };

  pintar();
}
