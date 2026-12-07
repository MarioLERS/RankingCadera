// Geometria y deteccion automatica de los brazos de la maquina. Sin DOM: se prueba con node.

// Angulo INFERIOR en el vertice, aunque pase de 180 (en pantalla, y crece hacia abajo).
export function angulo(a, v, b) {
  const ax = a.x - v.x, ay = a.y - v.y, bx = b.x - v.x, by = b.y - v.y;
  const menor = Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI;
  // si la bisectriz del angulo menor mira hacia arriba, el inferior es el otro
  const bisectrizY = ay / Math.hypot(ax, ay) + by / Math.hypot(bx, by);
  return bisectrizY < -1e-9 ? 360 - menor : menor;
}

// Ajusta una recta al borde inferior de cada brazo. d = RGBA de la foto
// reescalada a unos 1536 px en su lado corto (las medidas son proporcionales a el).
export function detectar(d, W, H) {
  const L = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  const lado0 = Math.min(W, H);
  const u = v => Math.round(v * lado0);
  const oscuro = (x, y) => L[y * W + x] < 75;

  // 1. Poste central: columna negra estrecha con suelo claro a ambos lados.
  const grupos = [];
  const x0 = Math.round(W * 0.3), x1 = Math.round(W * 0.7), m = u(0.008);
  for (let y = Math.round(H * 0.4); y < Math.round(H * 0.85); y++) {
    let ini = -1;
    for (let x = x0; x <= x1; x++) {
      const o = x < x1 && oscuro(x, y);
      if (o && ini < 0) ini = x;
      if (o || ini < 0) continue;
      const w = x - ini, cx = (ini + x - 1) / 2;
      // a la izquierda se admite mas sombra (la que proyecta el propio poste)
      if (w >= u(0.012) && w <= u(0.032) && L[y * W + ini - m] > 82 && L[y * W + x + m] > 105) {
        const g = grupos.find(g => y - g.fin <= 2 && Math.abs(cx - g.cx) < u(0.006));
        if (g) { g.n++; g.fin = y; g.cx = (g.cx * (g.n - 1) + cx) / g.n; }
        else grupos.push({ n: 1, fin: y, cx });
      }
      ini = -1;
    }
  }
  const nota = g => g.n - Math.abs(g.cx - W / 2) * 0.2;
  const poste = grupos.filter(g => g.n >= u(0.014)).sort((a, b) => nota(b) - nota(a))[0];
  if (!poste) return null;
  const cx = poste.cx, base = poste.fin;

  // 2. Puntos del borde inferior (oscuro arriba, claro abajo) y recta que mas columnas apoyan.
  const recta = (lado, claro) => {
    const puntos = [];
    for (let dx = u(0.065); dx <= u(0.17); dx++) {
      const x = Math.round(cx + lado * dx);
      if (x < 0 || x >= W) break;
      for (let y = Math.max(8, base - u(0.13)); y < Math.min(H - 9, base + u(0.005)); y++) {
        if (!oscuro(x, y) || oscuro(x, y + 1)) continue;
        let arriba = 0, abajo = 0;
        for (let k = 1; k <= 7; k++) { arriba += oscuro(x, y - k + 1); abajo += L[(y + k) * W + x] > claro; }
        if (arriba < 6 || abajo < 5) continue;
        // posicion con precision menor que un pixel: maximo salto de luminancia
        let borde = y, salto = 0;
        for (let j = y - 2; j <= y + 2; j++) {
          const s = L[(j + 1) * W + x] - L[(j - 1) * W + x];
          if (s > salto) { salto = s; borde = j; }
        }
        const v = k => L[(borde + k) * W + x];
        const g0 = v(0) - v(-1), g1 = v(1) - v(0), g2 = v(2) - v(1), den = g0 - 2 * g1 + g2;
        const sub = den ? Math.max(-0.5, Math.min(0.5, (g0 - g2) / (2 * den))) : 0;
        puntos.push({ y: borde + 0.5 + sub, dx });
      }
    }
    let mejor = null;
    for (let i = 0; i < puntos.length; i += 2) {
      for (let j = i + 1; j < puntos.length; j += 3) {
        const p = puntos[i], q = puntos[j];
        if (q.dx - p.dx < u(0.025)) continue;
        const pend = (q.y - p.y) / (q.dx - p.dx);   // caida por pixel hacia fuera
        const grados = Math.atan(pend) * 180 / Math.PI;
        const enCentro = p.y - pend * p.dx;
        if (grados < -20 || grados > 38 || enCentro > base - u(0.018) || enCentro < base - u(0.1)) continue;
        const cols = new Set();
        for (const r of puntos) if (Math.abs(r.y - (p.y + pend * (r.dx - p.dx))) < 1.6) cols.add(r.dx);
        if (!mejor || cols.size > mejor.n) mejor = { n: cols.size, pend, b: enCentro };
      }
    }
    if (!mejor) return null;
    let { pend, b } = mejor, dentro;
    for (let it = 0; it < 3; it++) {                  // minimos cuadrados sobre sus apoyos
      dentro = puntos.filter(r => Math.abs(r.y - (b + pend * r.dx)) < 1.8);
      const n = dentro.length;
      const mx = dentro.reduce((s, r) => s + r.dx, 0) / n, my = dentro.reduce((s, r) => s + r.y, 0) / n;
      pend = dentro.reduce((s, r) => s + (r.dx - mx) * (r.y - my), 0) / dentro.reduce((s, r) => s + (r.dx - mx) ** 2, 0);
      b = my - pend * mx;
    }
    return { m: pend, b, columnas: new Set(dentro.map(r => r.dx)).size };
  };

  // Primero exige suelo claro bajo el brazo; solo si hay pocas columnas admite sombra.
  const minimo = u(0.04);
  const brazo = lado => {
    const a = recta(lado, 100);
    if (a && a.columnas >= minimo) return a;
    const b = recta(lado, 90);
    return b && (!a || b.columnas > a.columnas * 1.5) ? b : a;
  };

  const izq = brazo(-1), der = brazo(1);
  if (!izq || !der) return null;
  const grados = r => Math.atan(r.m) * 180 / Math.PI;
  return {
    angulo: 180 - grados(izq) - grados(der),
    fiable: Math.min(izq.columnas, der.columnas) >= u(0.026),
    cx, izq, der, lado: lado0,
  };
}

// Convierte las dos rectas en los tres puntos que se ven y se arrastran: [extremo, vertice, extremo].
export function puntosDe({ cx, izq, der, lado }) {
  const suma = izq.m + der.m;
  let t = Math.abs(suma) > 1e-3 ? (izq.b - der.b) / suma : 0;   // cruce de las dos rectas
  const cruza = Math.abs(t) < lado * 0.04 && Math.abs(suma) > 1e-3;
  if (!cruza) t = 0;
  const vy = cruza ? der.b + der.m * t : (izq.b + der.b) / 2;
  const v = { x: cx + t, y: vy };
  const largo = lado * 0.155;
  return [
    { x: v.x - largo, y: vy + izq.m * largo },
    v,
    { x: v.x + largo, y: vy + der.m * largo },
  ];
}
