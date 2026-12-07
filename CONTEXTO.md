# Contexto del proyecto — Ranking de movilidad de cadera Dominicos 26-27

Estado a 2026-12-07: **publicada y en funcionamiento** en https://rankingmovilidad.web.app (confirmado por Jordi).
Instrucciones de montaje y uso: `README.md`. Diseño original: `docs/superpowers/specs/`.

## Reglas al trabajar aquí
- Repositorio público (github.com/MarioLERS/RankingCadera): no escribir la edad ni el número de porteros.
- Fotos de porteros solo en `pruebas/` (fuera de git). Nunca en `public/` ni en commits.
- Publicar: `npx firebase-tools deploy --only hosting` (lo ejecuta Jordi). Solo sube `public/`.
  No usar `deploy` sin `--only hosting`: `firestore.rules` tiene UID de ejemplo y pisaría las reglas reales.
- Las reglas reales se editan a mano en la consola de Firebase.
- `git push` a este repo lo bloqueó el control de permisos: lo hace Jordi.
- Jordi a veces tiene `README.md` abierto en otro programa, que lo bloquea o le estropea el formato al guardar.

## Archivos
| Archivo | Qué hace |
|---|---|
| `public/index.html`, `public/css/app.css` | Pantallas y estilo |
| `public/js/app.js` | Interfaz: acceso, ranking, ficha, edición, publicación del Top 5 |
| `public/js/ranking.js` | Mejoras, orden, empates, filtros, categorías, Top 5 (`resumenTop`) |
| `public/js/roles.js` | Cuenta y enlace de cada categoría |
| `public/js/store.js`, `config.js` | Firebase (Auth y Firestore) y modo `?demo` |
| `public/js/ocr.js` | Lee la cifra del recuadro azul (Tesseract.js) |
| `public/js/medir.js` | Ángulo y detección automática de los brazos |
| `public/js/medidor.js` | Tres puntos arrastrables con lupa |
| `public/js/chart.js` | Dibujo del ángulo y gráfico de evolución |
| `firestore.rules` | Plantilla de permisos |
| `tests/` | `npm test` (22 tests) |

## Qué hace la web
- **Pestañas:** "Rango movimiento cadera", "Mejora desde el inicio" (última menos primera),
  "Mejora última medición" (última menos penúltima). Siempre de mayor a menor, en grados.
- **Podio:** oro, plata y bronce según posición con los filtros activos. Empates comparten puesto y color.
  Sin dato, al final y sin medalla. Una mejora negativa también puede tener medalla.
- **Categorías:** IM, IF, CM, CF, JM, JF. El género se deduce de la categoría (se llama "Género", no "Sexo").
- **Porteros:** enlace `?c=XX` y código propio de la categoría. Pestañas "Mi categoría" (filtro de equipo,
  fichas con historial) y "Top 5 global" (sin fichas).
- **Entrenadores:** enlace sin `?c`, email y contraseña. Ven todo y editan. Admite varios.
- **Top 5:** documento `resumen/top`, con fotos reducidas. Lo escribe la web del entrenador; si nadie
  entra como entrenador, no se actualiza.
- **Foto oficial y de medición:** desde galería o con el botón de cámara. La de medición no se sube.

## Medición del ángulo
- Foto con recuadro azul (imagy): se lee la cifra. Foto sin medir: medidor con propuesta automática.
- Siempre el **ángulo inferior**, aunque pase de 180 (máximo 270). Criterio de Jordi: líneas por el
  borde inferior de los brazos de la máquina, vértice en la barra metálica.
- La cifra siempre se puede escribir o corregir.
- Precisión del automático en 10 fotos reales: media 1,8°, máximo 2,8° frente a Jordi; margen aceptable
  para Jordi 2°. Por eso se revisa siempre. No aplicar una corrección fija.
  Fotos en `pruebas/auto/foto-1..10.jpg`; medidas de Jordi, en orden:
  138.7, 163.9, 154.5, 162.3, 147.2, 159.1, 171.6, 173.3, 151.7, 156.1.
- Las fotos deben ser verticales, desde la misma posición y altura.
- Fotos ya medidas en imagy por encima de 180: el recuadro puede mostrar el ángulo superior (360 menos el real).

## Historial de cambios (2026-12-07)
1. Web inicial: ranking, fichas, edición, lectura del recuadro azul, Firebase.
2. Nuevos nombres de las tres pestañas.
3. Pasa de GitHub Pages a Firebase Hosting; web movida a `public/`.
4. Medidor de tres puntos con detección automática.
5. Ángulo inferior también por encima de 180.
6. "Sexo" pasa a "Género".
7. Podio oro, plata y bronce.
8. Botón para hacer la foto con la cámara.
9. Acceso por categoría con enlace y código propios, y Top 5 global. Desaparece el código común.

## Sin verificar o pendiente
- Detección automática por encima de 180: solo probada con imágenes simuladas. Faltan las fotos reales
  de los dos casos y la medida de Jordi.
- Arrastre con el dedo y cámara en móvil real: no probados por Claude.
- Consentimiento: el club debe confirmar que cubre mostrar medidas a otros porteros.
