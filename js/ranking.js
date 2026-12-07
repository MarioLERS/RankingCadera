export const CATEGORIAS = {
  IM: 'Infantil Masculino', IF: 'Infantil Femenino',
  CM: 'Cadete Masculino', CF: 'Cadete Femenino',
  JM: 'Juvenil Masculino', JF: 'Juvenil Femenino',
};
export const sexoDe = categoria => categoria?.slice(-1) ?? '';

const redondear = n => Math.round(n * 10) / 10;

export const ordenarMediciones = (mediciones = []) =>
  [...mediciones].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creada - b.creada);

export function stats(portero) {
  const m = ordenarMediciones(portero.mediciones);
  const ultima = m.at(-1);
  const desde = otra => (m.length > 1 ? redondear(ultima.angulo - otra.angulo) : null);
  return {
    actual: ultima ? ultima.angulo : null,
    mejoraPrimera: desde(m[0]),
    mejoraAnterior: desde(m.at(-2)),
  };
}

const CAMPO = { actual: 'actual', primera: 'mejoraPrimera', anterior: 'mejoraAnterior' };

export function ranking(porteros, orden = 'actual', filtros = {}) {
  const filas = porteros
    .filter(p =>
      (!filtros.categoria || p.categoria === filtros.categoria) &&
      (!filtros.equipo || p.equipo === filtros.equipo) &&
      (!filtros.sexo || sexoDe(p.categoria) === filtros.sexo))
    .map(portero => {
      const s = stats(portero);
      return { portero, stats: s, valor: s[CAMPO[orden]] };
    })
    .sort((a, b) =>
      (b.valor ?? -Infinity) - (a.valor ?? -Infinity) ||
      a.portero.nombre.localeCompare(b.portero.nombre, 'es'));

  filas.forEach((fila, i) => {
    if (fila.valor === null) fila.pos = null;
    else fila.pos = i > 0 && filas[i - 1].valor === fila.valor ? filas[i - 1].pos : i + 1;
  });
  return filas;
}
