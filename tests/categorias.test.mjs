import test from 'node:test';
import assert from 'node:assert/strict';
import { rolDe, emailDe, categoriaDeEnlace } from '../public/js/roles.js';
import { resumenTop } from '../public/js/ranking.js';

test('cada categoria tiene su cuenta y el resto de emails son de entrenador', () => {
  assert.equal(emailDe('IM'), 'porteros-im@ranking-cadera.app');
  assert.deepEqual(rolDe('porteros-jf@ranking-cadera.app'), { admin: false, categoria: 'JF' });
  assert.deepEqual(rolDe('alguien@correo.es'), { admin: true, categoria: null });
  assert.equal(rolDe('porteros@ranking-cadera.app'), null);        // cuenta comun antigua
  assert.equal(rolDe('porteros-zz@ranking-cadera.app'), null);
});

test('la categoria sale del enlace, sin distinguir mayusculas', () => {
  assert.equal(categoriaDeEnlace('?c=cm'), 'CM');
  assert.equal(categoriaDeEnlace('?demo&c=IF'), 'IF');
  assert.equal(categoriaDeEnlace('?c=XX'), null);
  assert.equal(categoriaDeEnlace(''), null);
});

const p = (id, ...angulos) => ({
  id, nombre: id, categoria: 'CM', equipo: 'secreto', foto: 'f-' + id,
  mediciones: angulos.map((angulo, i) => ({ fecha: `2026-0${i + 1}-01`, angulo, creada: i })),
});

test('top 5 por cada orden, sin historial ni equipo', () => {
  const lista = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => p(id, 140, 150 + i));
  lista.push(p('unica', 190), p('vacia'));
  const top = resumenTop(lista);
  assert.deepEqual(top.actual.map(f => f.id), ['unica', 'g', 'f', 'e', 'd']);
  assert.deepEqual(top.primera.map(f => f.id), ['g', 'f', 'e', 'd', 'c']);
  assert.deepEqual(top.actual[1], { id: 'g', pos: 2, nombre: 'g', categoria: 'CM', foto: 'f-g', valor: 156 });
});

test('los empatados en el quinto puesto entran todos y nadie sin dato', () => {
  const top = resumenTop([p('a', 180), p('b', 170), p('c', 160), p('d', 155), p('e', 150), p('f', 150), p('g', 140), p('x')]);
  assert.deepEqual(top.actual.map(f => f.pos), [1, 2, 3, 4, 5, 5]);
  assert.deepEqual(top.anterior, []);
});
