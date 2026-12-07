import test from 'node:test';
import assert from 'node:assert/strict';
import { angulo, detectar, puntosDe } from '../public/js/medir.js';

const cerca = (a, b, margen) => assert.ok(Math.abs(a - b) <= margen, `${a} no esta a ${margen} de ${b}`);
const p = (x, y) => ({ x, y });

test('angulo entre tres puntos, con el vertice en medio', () => {
  cerca(angulo(p(0, 0), p(10, 0), p(20, 0)), 180, 1e-9);
  cerca(angulo(p(10, 10), p(0, 0), p(-10, 10)), 90, 1e-9);
  cerca(angulo(p(0, 10), p(100, 0), p(200, 10)), 180 - 2 * Math.atan(0.1) * 180 / Math.PI, 1e-9);
});

test('mide siempre el angulo inferior, tambien por encima de 180', () => {
  // extremos mas altos que el vertice (en pantalla, y crece hacia abajo)
  const caida = Math.atan(0.1) * 180 / Math.PI;
  cerca(angulo(p(0, -10), p(100, 0), p(200, -10)), 180 + 2 * caida, 1e-9);
  cerca(angulo(p(0, -10), p(100, 0), p(200, 10)), 180, 1e-9);
});

// Maquina de mentira: suelo claro, poste central y dos brazos negros con caida conocida.
function maquina(caidaIzq, caidaDer) {
  const W = 1536, H = 2048, d = new Uint8ClampedArray(W * H * 4).fill(190);
  const negro = (x, y) => d.set([25, 25, 25, 255], (y * W + x) * 4);
  const cx = 768, base = 1400, vy = base - 80;
  for (let y = base - 60; y <= base; y++) for (let x = cx - 14; x <= cx + 14; x++) negro(x, y);
  for (const [lado, grados] of [[-1, caidaIzq], [1, caidaDer]]) {
    const m = Math.tan(grados * Math.PI / 180);
    for (let dx = 60; dx <= 330; dx++) {
      const borde = Math.round(vy + m * dx);
      for (let y = borde - 22; y <= borde; y++) negro(cx + lado * dx, y);
    }
  }
  return { d, W, H };
}

for (const [i, j] of [[20, 20], [8, 12], [2, 1], [-3, -2], [-8, -7]]) {
  test(`detecta brazos con caidas de ${i} y ${j} grados`, () => {
    const { d, W, H } = maquina(i, j);
    const det = detectar(d, W, H);
    cerca(det.angulo, 180 - i - j, 0.5);
    assert.equal(det.fiable, true);
    const [a, v, b] = puntosDe(det);
    cerca(angulo(a, v, b), det.angulo, 0.2);
    assert.ok(a.x < v.x && v.x < b.x);
  });
}

test('sin maquina devuelve null', () => {
  assert.equal(detectar(new Uint8ClampedArray(600 * 800 * 4).fill(190), 600, 800), null);
});
