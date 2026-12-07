// Lee el angulo del recuadro azul. Todo ocurre en el navegador: la foto no se sube.
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js';

export function parseAngulo(texto) {
  const m = String(texto).match(/(?<!\d)(\d{2,3})[.,](\d)(?!\d)/);
  if (!m) return null;
  const n = Number(`${m[1]}.${m[2]}`);
  return n <= 180 ? n : null;
}

const esAzul = (r, g, b) => b > 170 && r < 120 && g > 70 && g < 180 && b - r > 90;

// Mayor mancha azul con forma de rectangulo relleno (descarta las lineas de la medicion).
export function buscarRecuadro(d, ancho, alto) {
  const azul = new Uint8Array(ancho * alto);
  for (let i = 0; i < azul.length; i++) azul[i] = esAzul(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) ? 1 : 0;

  const pila = new Int32Array(ancho * alto);
  let mejor = null, mejorArea = 0;
  for (let inicio = 0; inicio < azul.length; inicio++) {
    if (!azul[inicio]) continue;
    let n = 0, tope = 0, x0 = ancho, x1 = 0, y0 = alto, y1 = 0;
    pila[tope++] = inicio;
    azul[inicio] = 0;
    while (tope) {
      const i = pila[--tope], x = i % ancho, y = (i - x) / ancho;
      n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < ancho - 1 ? i + 1 : -1, i - ancho, i + ancho]) {
        if (j >= 0 && j < azul.length && azul[j]) { azul[j] = 0; pila[tope++] = j; }
      }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, forma = w / h;
    if (h >= 12 && forma > 1.8 && forma < 6 && n / (w * h) > 0.55 && n > mejorArea) {
      mejor = { x: x0, y: y0, w, h };
      mejorArea = n;
    }
  }
  return mejor;
}

const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Recorta el recuadro y lo deja como texto negro sobre fondo blanco.
function prepararRecorte(origen, caja) {
  const dx = Math.round(caja.w * 0.06), dy = Math.round(caja.h * 0.1);
  const sw = caja.w - 2 * dx, sh = caja.h - 2 * dy;
  const alto = 90, ancho = Math.round(sw * alto / sh), margen = 20;
  const c = lienzo(ancho + 2 * margen, alto + 2 * margen);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(origen, caja.x + dx, caja.y + dy, sw, sh, margen, margen, ancho, alto);
  const img = ctx.getImageData(margen, margen, ancho, alto);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 255 - Math.max(0, Math.min(255, (img.data[i] - 90) * 255 / 140));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.putImageData(img, margen, margen);
  return c;
}

export async function leerAngulo(archivo) {
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const c = lienzo(Math.round(bitmap.width * escala), Math.round(bitmap.height * escala));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  const caja = buscarRecuadro(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  if (!caja) return { angulo: null, recorte: null };

  const vista = lienzo(caja.w, caja.h);
  vista.getContext('2d').drawImage(c, caja.x, caja.y, caja.w, caja.h, 0, 0, caja.w, caja.h);
  const recorte = vista.toDataURL('image/png');

  const { default: Tesseract } = await import(TESSERACT);
  const worker = await Tesseract.createWorker('eng');
  try {
    await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789.,°·- ' });
    const { data } = await worker.recognize(prepararRecorte(c, caja));
    return { angulo: parseAngulo(data.text), recorte, texto: data.text.trim() };
  } finally {
    await worker.terminate();
  }
}
