# Ranking de cadera — Plan de implementación

**Spec:** ../specs/2026-12-07-ranking-cadera-design.md
**Ejecución:** inline, en una sesión. Plan compacto a propósito: el código vive en los archivos.
**Stack:** HTML + CSS + módulos ES sin paso de compilación; Firebase (Auth, Firestore) y Tesseract.js desde CDN; tests con `node --test`.

## Restricciones
Las de la spec. Además: nombres y equipos se insertan siempre como texto (nunca HTML); fotos de porteros fuera de git.

## Tareas
1. [x] `js/ranking.js` + `tests/ranking.test.mjs` (test primero)
   - `stats(portero) -> {actual, mejoraPrimera, mejoraAnterior}` (null si no aplica)
   - `ranking(porteros, orden, filtros) -> [{pos, portero, stats, valor}]`; orden: `actual|primera|anterior`; filtros `{categoria, equipo, sexo}`
   - `CATEGORIAS`, `sexoDe(categoria)`
2. [x] `js/ocr.js` + `tests/ocr.test.mjs` (test primero)
   - `parseAngulo(texto) -> number|null`
   - `buscarRecuadro(rgba, ancho, alto) -> {x,y,w,h}|null`
   - `leerAngulo(file) -> {angulo, recorte}`
3. [x] `js/store.js`, `js/config.js`, `firestore.rules`
   - `crearStore() -> {entrarCodigo, entrarAdmin, salir, alCambiarSesion, escuchar, guardarPortero, borrarPortero}`
   - Modo `?demo` en memoria para probar sin Firebase
4. [x] `index.html`, `css/app.css`, `js/app.js`, `js/chart.js` (con taste skill): acceso, ranking, ficha, edición
5. [x] Verificación en navegador: 4 fotos de ejemplo, móvil y escritorio
6. [x] `README.md` con la puesta en marcha de Firebase; commit
7. [ ] Con Jordi: crear proyecto Firebase, probar reglas, publicar en GitHub Pages
