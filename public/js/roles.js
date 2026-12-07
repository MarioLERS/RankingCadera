// Quien es quien: una cuenta compartida por categoria; cualquier otra es de entrenador.
// La seguridad real la ponen las reglas de firestore.rules.
import { CATEGORIAS } from './ranking.js';

const DOMINIO = '@ranking-cadera.app';

export const emailDe = categoria => `porteros-${categoria.toLowerCase()}${DOMINIO}`;

export function rolDe(email) {
  if (!email.endsWith(DOMINIO)) return { admin: true, categoria: null };
  const categoria = email.match(/^porteros-([a-z]{2})@/)?.[1].toUpperCase();
  return Object.hasOwn(CATEGORIAS, categoria ?? '') ? { admin: false, categoria } : null;
}

export function categoriaDeEnlace(busqueda) {
  const c = new URLSearchParams(busqueda).get('c')?.toUpperCase();
  return Object.hasOwn(CATEGORIAS, c ?? '') ? c : null;
}
