import { FIREBASE } from './config.js';
import { rolDe, emailDe, categoriaDeEnlace } from './roles.js';
import { resumenTop } from './ranking.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0';
const nuevoId = () => crypto.randomUUID();

const campos = p => ({ nombre: p.nombre, categoria: p.categoria, equipo: p.equipo, foto: p.foto ?? '' });
const conMedicion = (lista, m) =>
  m.id ? lista.map(x => (x.id === m.id ? { ...x, ...m } : x)) : [...lista, { ...m, id: nuevoId(), creada: Date.now() }];

export const esDemo = new URLSearchParams(location.search).has('demo');

export async function crearStore() {
  if (esDemo) return storeDemo();
  if (!FIREBASE.apiKey) throw new Error('sin-configurar');

  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = initializeApp(FIREBASE);
  const a = auth.getAuth(app);
  const db = fs.getFirestore(app);
  const ref = id => fs.doc(db, 'porteros', id);

  // Transaccion: falla si no hay conexion, en vez de quedarse pendiente sin avisar.
  const cambiarMediciones = (porteroId, cambio) => fs.runTransaction(db, async t => {
    const snap = await t.get(ref(porteroId));
    t.update(ref(porteroId), { mediciones: cambio(snap.data().mediciones ?? []) });
  });

  return {
    entrarCodigo: (categoria, codigo) => auth.signInWithEmailAndPassword(a, emailDe(categoria), codigo),
    entrarAdmin: (email, clave) => auth.signInWithEmailAndPassword(a, email, clave),
    salir: () => auth.signOut(a),
    alCambiarSesion: cb => auth.onAuthStateChanged(a, u => {
      const rol = u ? rolDe(u.email) : null;
      if (u && !rol) return auth.signOut(a);   // la cuenta comun antigua ya no vale
      cb(rol);
    }),
    // categoria null = todos (entrenador); las reglas impiden a un portero pedir otra cosa.
    escuchar: (categoria, cb, error) => {
      const todos = fs.collection(db, 'porteros');
      return fs.onSnapshot(categoria ? fs.query(todos, fs.where('categoria', '==', categoria)) : todos,
        s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), error);
    },
    escucharTop: (cb, error) => fs.onSnapshot(fs.doc(db, 'resumen', 'top'), s => cb(s.data() ?? null), error),
    publicarTop: top => fs.setDoc(fs.doc(db, 'resumen', 'top'), top),
    guardarPortero: p => {
      const id = p.id ?? nuevoId();
      return fs.runTransaction(db, async t => {
        const snap = await t.get(ref(id));
        if (snap.exists()) t.update(ref(id), campos(p));
        else t.set(ref(id), { ...campos(p), mediciones: [] });
      });
    },
    borrarPortero: id => fs.runTransaction(db, async t => { t.delete(ref(id)); }),
    guardarMedicion: (porteroId, m) => cambiarMediciones(porteroId, l => conMedicion(l, m)),
    borrarMedicion: (porteroId, id) => cambiarMediciones(porteroId, l => l.filter(x => x.id !== id)),
  };
}

// Datos inventados en memoria, para probar la web sin Firebase (?demo).
function storeDemo() {
  const med = (...v) => v.map((angulo, i) => ({ id: nuevoId(), fecha: `2026-${String(9 + i).padStart(2, '0')}-15`, angulo, creada: i }));
  let porteros = [
    ['Portera Uno', 'JF', 'Juvenil A', med(149.5, 153.2, 158.7)],
    ['Portero Dos', 'CM', 'Cadete A', med(160.8, 161.4, 162.3)],
    ['Portero Tres', 'CM', 'Cadete B', med(151.0, 164.4, 163.9)],
    ['Portera Cuatro', 'IF', 'Infantil A', med(128.4, 133.0, 139.1)],
    ['Portero Cinco', 'JM', 'Juvenil A', med(147.6)],
    ['Portera Seis', 'CF', 'Cadete A', []],
  ].map(([nombre, categoria, equipo, mediciones]) => ({ id: nuevoId(), nombre, categoria, equipo, foto: '', mediciones }));
  let sesion = null, alSesion = () => {}, alDatos = () => {}, publicado = null, soloDe = null;
  const emitir = () => alDatos(structuredClone(porteros.filter(p => !soloDe || p.categoria === soloDe)));
  const entrar = async rol => { sesion = rol; alSesion(sesion); };
  const enPortero = (id, f) => { porteros = porteros.map(p => (p.id === id ? f(p) : p)); emitir(); };
  return {
    entrarCodigo: () => entrar({ admin: false, categoria: categoriaDeEnlace(location.search) }),
    entrarAdmin: () => entrar({ admin: true, categoria: null }),
    salir: async () => { sesion = null; alSesion(null); },
    alCambiarSesion: cb => { alSesion = cb; cb(sesion); },
    escuchar: (categoria, cb) => { soloDe = categoria; alDatos = cb; emitir(); return () => { alDatos = () => {}; }; },
    escucharTop: cb => { cb(publicado ?? { listas: resumenTop(porteros) }); return () => {}; },
    publicarTop: async top => { publicado = top; },
    guardarPortero: async p => {
      if (porteros.some(x => x.id === p.id)) return enPortero(p.id, x => ({ ...x, ...campos(p) }));
      porteros.push({ id: nuevoId(), ...campos(p), mediciones: [] });
      emitir();
    },
    borrarPortero: async id => { porteros = porteros.filter(p => p.id !== id); emitir(); },
    guardarMedicion: async (id, m) => enPortero(id, p => ({ ...p, mediciones: conMedicion(p.mediciones, m) })),
    borrarMedicion: async (id, mid) => enPortero(id, p => ({ ...p, mediciones: p.mediciones.filter(x => x.id !== mid) })),
  };
}
