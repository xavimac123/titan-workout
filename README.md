# Titan Workout

PWA mobile-first para planificar y registrar entrenamiento. Propone la semana según equipo, nivel, objetivo y molestias, y guía cada sesión serie por serie.

## Uso

- Abre la URL publicada en el teléfono y elige "Añadir a la pantalla de inicio".
- Funciona sin conexión: los datos viven en IndexedDB de ese dispositivo.
- Cuenta con Google opcional (ver abajo). Sin ella, respaldo manual en JSON (Ajustes → Importar/Respaldo JSON). Para pasar datos a otro teléfono, exporta en el origen e importa en el destino.

## Desarrollo

Sin build: HTML, CSS y JavaScript plano.

```
index.html         Estructura y carga de scripts
styles.css         Tema oscuro
js/catalog.js, ejercicios2-5.js, nombres.js   Catálogo, nombres y técnica
js/malla.js        Malla humana (generada; derivada de MakeHuman, CC0 1.0)
js/musculos.js     Contornos de los músculos que se pintan sobre la malla
js/figura3d.js     Motor WebGL2: esqueleto, cinemática inversa, luz y equipo
js/poses.js        Movimientos en 3D y qué ejercicio usa cada uno
js/anim.js, figura.js   Dibujo 2D de reserva si el navegador no tiene WebGL2
js/logic.js        Propuesta semanal, sesión, metas, molestias, progresión, fases
js/app.js          Pantallas: Hoy, Plan, Ejercicios, Progreso, Ajustes y sesión guiada
js/anatomia.js     Zonas anatómicas, clasificación de cada ejercicio (ANAT) y fuentes
js/salud.js        Meta con fecha, nutrición, suelo pélvico, dosis personal, unión de datos, fundamentos
js/config.js       Configuración de Firebase (null = sin cuentas)
js/nube.js         Inicio de sesión con Google y sincronización
js/fb.js           SDK de Firebase 13 empaquetado; solo se descarga si hay configuración
firestore.rules    Reglas: cada persona accede solo a lo suyo
_headers           Cabeceras para Cloudflare Pages
privacidad.html    Política de privacidad (borrador)
fonts/             Barlow y Barlow Condensed (SIL OFL)
js/db.js           IndexedDB
sw.js              Uso sin conexión
tests/             node tests/logic-smoke.js
```

Para añadir un ejercicio con figura: agrégalo al catálogo y asígnale un movimiento en `MAP` (js/poses.js).
Al publicar, sube la versión de `CACHE` en `sw.js`.

## Activar cuentas

1. Crea un proyecto en la consola de Firebase, habilita Authentication › Google y crea Firestore en modo producción.
2. Publica `firestore.rules` en Firestore › Reglas.
3. Registra una app web y copia su `firebaseConfig` en `js/config.js`.
4. Añade el dominio de la app en Authentication › Configuración › Dominios autorizados.
5. Sube `CACHE` en `sw.js` y publica.

## Limitaciones conocidas

- Las fotos se guardan para comparar; la app no las interpreta.
- El repositorio es público: no guardes en él datos personales. Los tuyos viven solo en el teléfono.
- Las fotos no se sincronizan: se quedan en cada teléfono.
- Las estimaciones de peso a bajar usan un ritmo orientativo de 0,4–0,7 % del peso por semana, o el ritmo real si hay registros.
- Aviso: no ofrece recomendaciones médicas. Consulta a un profesional antes de iniciar o cambiar tu entrenamiento o alimentación.
