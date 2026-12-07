# Ranking de movilidad de cadera Dominicos 26-27 — Diseño

Aprobado en conversación el 2026-12-07.

## Objetivo
Web con el ranking de apertura de cadera de los porteros. Los porteros consultan. Solo Jordi edita.

## Arquitectura
- Web estática independiente de HK Stats, en GitHub Pages (repositorio público, solo código y escudo).
- Proyecto Firebase nuevo, plan gratuito: Authentication (email/contraseña) y Firestore. Sin Firebase Storage.
- Idioma: castellano. Uso principal en móvil, válida en ordenador. No es PWA.

## Acceso y permisos
- Porteros: cuenta compartida; la web solo pide el código común (mínimo 6 caracteres), que es su contraseña.
- Administrador: email y contraseña de Jordi.
- Reglas de Firestore por UID: leen esos dos UID; escribe solo el UID del administrador. Cualquier otro usuario, aunque se registre, no lee nada.

## Datos
Colección `porteros`, un documento por portero:
- `nombre`
- `categoria`: IM, IF, CM, CF, JM, JF (Infantil, Cadete, Juvenil; Masculino, Femenino)
- `equipo`: texto libre con sugerencias de los ya usados
- `foto`: foto oficial reducida a JPEG de unos 400 px, guardada en el documento
- `mediciones`: lista de `{id, fecha, angulo, creada}`; ángulo inferior, entre 0 y 270 con un decimal (puede pasar de 180)

El sexo se deduce de la categoría, así no pueden contradecirse.

## Ranking
- Mediciones ordenadas por fecha; a igual fecha, por momento de creación.
- Tres órdenes, siempre de mayor a menor:
  1. Ángulo de la última medición.
  2. Mejora desde la primera: última menos primera, en grados.
  3. Mejora desde la anterior: última menos penúltima, en grados.
- Mejoras negativas se muestran y ordenan como negativas.
- Con una sola medición la mejora es "—" y el portero va al final. Sin mediciones va al final en los tres órdenes.
- Empates (a un decimal) comparten posición.
- Filtros por categoría, equipo y sexo. La posición se recalcula dentro del filtro.
- Cada fila: posición, foto, nombre, categoría, ángulo actual y mejora.

## Ficha del portero
Visible para porteros y administrador: foto, datos, historial con fechas y gráfico de evolución.

## Edición (solo administrador)
- Crear, editar y borrar porteros. Borrar pide confirmación.
- Añadir medición: elegir portero y foto, o escribir la cifra a mano.
- Fecha por defecto hoy, editable.
- Editar y borrar mediciones. Borrar pide confirmación.

## Lectura del ángulo
- Se hace en el navegador. La foto de medición no se sube ni se guarda.
- Se localiza el rectángulo azul relleno (no las líneas azules), se recorta, se binariza y se lee con Tesseract.js.
- El texto es "1 · 158.7°": se toma el ángulo, no el índice "1".
- La web muestra el recorte y el valor leído. Nada se guarda sin que Jordi confirme.
- Si no encuentra el recuadro o la lectura no es válida, avisa y permite escribirlo a mano.

## Errores
- Código o contraseña incorrectos: mensaje claro.
- Sin conexión o fallo al guardar: mensaje y los datos del formulario se conservan.

## Aspecto
Negro y blanco del club, azul de la medición como acento, escudo en la cabecera. Se desarrolla con taste skill.

## Pruebas
- Cálculo de mejoras, órdenes, empates y filtros: tests automáticos.
- Lectura de las 4 fotos de ejemplo (carpeta `pruebas/`, fuera de git): 158.7, 162.3, 163.9, 139.1.
- Reglas de Firestore: la cuenta de porteros no puede escribir; una cuenta ajena no puede leer.

## Pasos manuales de Jordi
Crear el proyecto Firebase y las dos cuentas (guiado paso a paso).


## Cambio de enfoque: acceso por categoría (sustituye a "Acceso y permisos")
- Una cuenta y un código por categoría; enlace `?c=XX`. Desaparece el código común.
- Cada categoría lee solo sus porteros (con fichas) y `resumen/top`.
- `resumen/top`: cinco primeros de cada orden (todas las categorías y géneros; empates en el 5º incluidos),
  con puesto, foto reducida, nombre, categoría y cifra. Sin historial. Lo publica la web del entrenador.
- Porteros: pestañas "Mi categoría" (filtro de equipo) y "Top 5 global". Entrenadores: como antes.
