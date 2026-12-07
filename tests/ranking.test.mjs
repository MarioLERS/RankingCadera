import test from 'node:test';
import assert from 'node:assert/strict';
import { stats, ranking, sexoDe } from '../public/js/ranking.js';

const m = (fecha, angulo, creada = 0) => ({ fecha, angulo, creada });
const p = (nombre, mediciones, categoria = 'CM', equipo = 'A') => ({ id: nombre, nombre, categoria, equipo, mediciones });

test('mejoras: primera y anterior, ordenando por fecha y no por orden de alta', () => {
  const s = stats(p('x', [m('2026-11-01', 150.1), m('2026-09-01', 140), m('2026-10-01', 155.3)]));
  assert.deepEqual(s, { actual: 150.1, mejoraPrimera: 10.1, mejoraAnterior: -5.2 });
});

test('misma fecha: manda la creada despues', () => {
  assert.equal(stats(p('x', [m('2026-09-01', 150, 2), m('2026-09-01', 140, 1)])).actual, 150);
});

test('una o ninguna medicion', () => {
  assert.deepEqual(stats(p('x', [m('2026-09-01', 140)])), { actual: 140, mejoraPrimera: null, mejoraAnterior: null });
  assert.deepEqual(stats(p('x', [])), { actual: null, mejoraPrimera: null, mejoraAnterior: null });
  assert.equal(stats({}).actual, null);
});

test('ordena de mayor a menor, empates comparten posicion y sin dato va al final', () => {
  const lista = [p('Dani', []), p('Ana', [m('2026-09-01', 150)]), p('Cruz', [m('2026-09-01', 160)]), p('Bea', [m('2026-09-01', 150)])];
  const r = ranking(lista, 'actual');
  assert.deepEqual(r.map(f => [f.portero.nombre, f.pos]), [['Cruz', 1], ['Ana', 2], ['Bea', 2], ['Dani', null]]);
});

test('mejora negativa ordena por debajo de cero y por encima de sin dato', () => {
  const lista = [
    p('Baja', [m('2026-09-01', 150), m('2026-10-01', 148)]),
    p('Unica', [m('2026-09-01', 170)]),
    p('Sube', [m('2026-09-01', 150), m('2026-10-01', 153)]),
  ];
  assert.deepEqual(ranking(lista, 'anterior').map(f => f.portero.nombre), ['Sube', 'Baja', 'Unica']);
  assert.deepEqual(ranking(lista, 'primera').map(f => f.valor), [3, -2, null]);
});

test('filtros recalculan posicion', () => {
  const lista = [
    p('A', [m('2026-09-01', 170)], 'CM', 'Uno'),
    p('B', [m('2026-09-01', 160)], 'CF', 'Uno'),
    p('C', [m('2026-09-01', 150)], 'JF', 'Dos'),
  ];
  assert.deepEqual(ranking(lista, 'actual', { sexo: 'F' }).map(f => [f.portero.nombre, f.pos]), [['B', 1], ['C', 2]]);
  assert.deepEqual(ranking(lista, 'actual', { categoria: 'JF' }).map(f => f.portero.nombre), ['C']);
  assert.deepEqual(ranking(lista, 'actual', { equipo: 'Uno', sexo: 'M' }).map(f => f.portero.nombre), ['A']);
  assert.equal(sexoDe('IF'), 'F');
});
