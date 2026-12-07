const NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attrs = {}, ...hijos) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...hijos);
  return e;
}

// Dibujo del angulo de apertura, como el que se ve en las fotos de medicion.
export function compas(angulo) {
  const semi = (angulo / 2) * Math.PI / 180;
  const r = 21, cx = 22, cy = 4;
  const dx = r * Math.sin(semi), dy = r * Math.cos(semi);
  const puntos = [[cx - dx, cy + dy], [cx, cy], [cx + dx, cy + dy]];
  return svg('svg', { viewBox: '0 0 44 26', class: 'compas', 'aria-hidden': 'true' },
    svg('polyline', { points: puntos.join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }),
    ...puntos.map(([x, y]) => svg('circle', { cx: x, cy: y, r: 2.5, fill: 'currentColor' })));
}

// Evolucion: una linea, escala visible y el valor de cada punto cuando caben.
export function grafico(mediciones, formato, fechaCorta) {
  const W = 320, H = 180, izq = 36, der = 18, sup = 20, inf = 24;
  const valores = mediciones.map(m => m.angulo);
  const min = Math.floor((Math.min(...valores) - 2) / 5) * 5;
  const techo = Math.ceil((Math.max(...valores) + 2) / 5) * 5;
  const paso = Math.max(5, Math.ceil((techo - min) / 4 / 5) * 5);
  const max = min + Math.ceil((techo - min) / paso) * paso;
  const n = mediciones.length;
  const x = i => (n === 1 ? (izq + W - der) / 2 : izq + 16 + i * (W - der - izq - 32) / (n - 1));
  const y = v => sup + (max - v) * (H - sup - inf) / (max - min);

  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'grafico', role: 'img',
    'aria-label': `Evolución: de ${formato(valores[0])} a ${formato(valores.at(-1))}` });
  for (let v = min; v <= max; v += paso) {
    g.append(svg('line', { x1: izq, x2: W - der, y1: y(v), y2: y(v) }),
      svg('text', { x: izq - 6, y: y(v) + 4, 'text-anchor': 'end' }, `${v}°`));
  }
  g.append(svg('polyline', { points: valores.map((v, i) => `${x(i)},${y(v)}`).join(' ') }));
  const cadaFecha = Math.max(1, Math.ceil(n / 5));
  mediciones.forEach((m, i) => {
    g.append(svg('circle', { cx: x(i), cy: y(m.angulo), r: 4 }));
    if (n <= 6 || i === n - 1) {
      g.append(svg('text', { x: x(i), y: y(m.angulo) - 9, 'text-anchor': 'middle', class: 'valor' }, formato(m.angulo)));
    }
    if ((n - 1 - i) % cadaFecha === 0) {
      g.append(svg('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, fechaCorta(m.fecha)));
    }
  });
  return g;
}
