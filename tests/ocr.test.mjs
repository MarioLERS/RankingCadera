import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAngulo, buscarRecuadro } from '../public/js/ocr.js';

test('parseAngulo toma el angulo y no el indice', () => {
  assert.equal(parseAngulo('1 · 158.7°'), 158.7);
  assert.equal(parseAngulo('1-162.3'), 162.3);
  assert.equal(parseAngulo('1.163.9°'), 163.9);
  assert.equal(parseAngulo('1 · 139,1°\n'), 139.1);
  assert.equal(parseAngulo('95.0°'), 95);
  assert.equal(parseAngulo('1 · 186.4°'), 186.4);
});

test('parseAngulo rechaza lecturas dudosas', () => {
  assert.equal(parseAngulo(''), null);
  assert.equal(parseAngulo('1587'), null);
  assert.equal(parseAngulo('958.7'), null);
  assert.equal(parseAngulo('1 · 271.0°'), null);
});

function lienzo(w, h) {
  const d = new Uint8ClampedArray(w * h * 4).fill(200);
  const rect = (x0, y0, rw, rh, c) => {
    for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) d.set([...c, 255], (y * w + x) * 4);
  };
  return { d, rect };
}
const AZUL = [52, 120, 230];

test('buscarRecuadro elige el rectangulo relleno, no la linea azul', () => {
  const { d, rect } = lienzo(400, 300);
  rect(20, 200, 360, 4, AZUL);
  rect(150, 100, 90, 32, AZUL);
  rect(170, 110, 50, 12, [255, 255, 255]);
  assert.deepEqual(buscarRecuadro(d, 400, 300), { x: 150, y: 100, w: 90, h: 32 });
});

test('buscarRecuadro devuelve null sin recuadro', () => {
  const { d, rect } = lienzo(400, 300);
  rect(20, 200, 360, 4, AZUL);
  assert.equal(buscarRecuadro(d, 400, 300), null);
});
