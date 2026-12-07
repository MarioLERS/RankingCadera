# Ranking de movilidad de cadera Dominicos 26-27

Web estática. Los porteros consultan con un código común; solo el entrenador edita.

## Probar sin Firebase

    python -m http.server 8765 --directory public

Abrir `http://localhost:8765/?demo`. Los datos son inventados y se pierden al recargar.
El código puede ser cualquiera; "Soy el entrenador" acepta cualquier email y contraseña.

## Conectar Firebase (una sola vez)

1. En https://console.firebase.google.com crea un proyecto nuevo (plan Spark, gratuito). Google Analytics no hace falta.
2. **Authentication** > Comenzar > activa **Correo electrónico/contraseña**.
3. Authentication > Users > Añadir usuario, dos veces:
   - tu email y una contraseña tuya (entrenador);
   - `porteros@ranking-cadera.app` y, como contraseña, el **código común** (mínimo 6 caracteres).
4. Copia el **UID** de cada uno de los dos usuarios.
5. **Firestore Database** > Crear base de datos > modo producción > ubicación europea.
6. Firestore > Reglas: pega `firestore.rules`, cambia `UID_ADMIN` y `UID_PORTEROS` por los UID y publica.
7. Configuración del proyecto > Tus apps > Web (`</>`): copia `apiKey`, `authDomain`, `projectId` y `appId` en `public/js/config.js`.

## Publicar

La web está en https://rankingmovilidad.web.app (solo se sube la carpeta `public/`).

    npx firebase-tools login
    npx firebase-tools deploy --only hosting

## Cuentas

Para cambiar el código común: borra el usuario de porteros, créalo de nuevo y pon su nuevo UID en las reglas.

## Comprobar los permisos

- Entrando con el código no aparece ningún botón de edición.
- En Firestore > Reglas > Zona de pruebas: una escritura con el UID de porteros debe denegarse,
  y una lectura con un UID inventado también.

## Medir

En "Nueva medición": una foto con recuadro azul se lee sola. Una foto sin medir abre el medidor,
que coloca las líneas en el borde inferior de los brazos; los puntos se arrastran y la cifra se puede escribir.
La detección automática difiere de la medida manual unos 2° de media: revisar siempre.

## Tests

    npm test

## Privacidad

No subas al repositorio fotos de porteros (`pruebas/` está excluida).
