# Ranking de movilidad de cadera Dominicos 26-27

Web estática. Los porteros consultan su categoría con un código; solo los entrenadores editan.

## Probar sin Firebase

    python -m http.server 8765 --directory public

Abrir `http://localhost:8765/?demo`. Los datos son inventados y se pierden al recargar.
Para ver como un portero añade `&c=CM` (u otra categoría). El código puede ser cualquiera; "Soy el entrenador" acepta cualquier email y contraseña.

## Conectar Firebase (una sola vez)

1. Proyecto en https://console.firebase.google.com (plan Spark, gratuito).
2. **Authentication** > activa **Correo electrónico/contraseña**.
3. **Firestore Database** > crear en modo producción, ubicación europea.
4. Configuración del proyecto > Tus apps > Web: copia `apiKey`, `authDomain`, `projectId` y `appId` en `public/js/config.js`.

## Cuentas y reglas

Authentication > Users > Añadir usuario:

- cada entrenador, con su email y contraseña;
- una cuenta por categoría, con el **código de esa categoría** como contraseña (mínimo 6 caracteres):
  `porteros-im@ranking-cadera.app`, `porteros-if@ranking-cadera.app`, `porteros-cm@ranking-cadera.app`,
  `porteros-cf@ranking-cadera.app`, `porteros-jm@ranking-cadera.app`, `porteros-jf@ranking-cadera.app`.

Firestore > Reglas: pega `firestore.rules`, sustituye cada `UID_...` por el UID de esa cuenta y publica.

Para cambiar un código: borra la cuenta, créala de nuevo y pon su nuevo UID en las reglas.

## Enlaces

- Entrenadores: https://rankingmovilidad.web.app
- Porteros: el mismo con `?c=IM`, `?c=IF`, `?c=CM`, `?c=CF`, `?c=JM` o `?c=JF` al final.

Cada categoría ve solo sus porteros y el Top 5 global. El Top 5 se actualiza cuando un entrenador
tiene la web abierta (al entrar o al guardar cambios).

## Publicar

La web está en https://rankingmovilidad.web.app (solo se sube la carpeta `public/`).

    npx firebase-tools login
    npx firebase-tools deploy --only hosting

## Medir

En "Nueva medición": una foto con recuadro azul se lee sola. Una foto sin medir abre el medidor,
que coloca las líneas en el borde inferior de los brazos; los puntos se arrastran y la cifra se puede escribir.
La detección automática difiere de la medida manual unos 2° de media: revisar siempre.

## Tests

    npm test

## Privacidad

No subas al repositorio fotos de porteros (`pruebas/` está excluida).
