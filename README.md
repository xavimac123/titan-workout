# Titan Workout

PWA mobile-first para planificar y registrar entrenamiento. Propone la semana según equipo, nivel, objetivo y molestias, y guía cada sesión serie por serie.

## Uso

- Abre la URL publicada en el teléfono y elige "Añadir a la pantalla de inicio".
- Funciona sin conexión: los datos viven en IndexedDB de ese dispositivo.
- Sin cuentas. Respaldo manual en JSON (Ajustes → Importar/Respaldo JSON). Para pasar datos a otro teléfono, exporta en el origen e importa en el destino.

## Desarrollo

Sin build: HTML, CSS y JavaScript plano.

```
index.html         Estructura y carga de scripts
styles.css         Tema oscuro
js/catalog.js, ejercicios2-4.js, nombres.js   Catálogo, nombres y técnica
js/malla.js        Malla humana (generada; derivada de MakeHuman, CC0 1.0)
js/musculos.js     Contornos de los músculos que se pintan sobre la malla
js/figura3d.js     Motor WebGL2: esqueleto, cinemática inversa, luz y equipo
js/poses.js        Movimientos en 3D y qué ejercicio usa cada uno
js/anim.js, figura.js   Dibujo 2D de reserva si el navegador no tiene WebGL2
js/logic.js        Propuesta semanal, sesión, metas, molestias, progresión, fases
js/app.js          Pantallas: Hoy, Plan, Ejercicios, Progreso, Ajustes y sesión guiada
js/db.js           IndexedDB
sw.js              Uso sin conexión
tests/             node tests/logic-smoke.js
```

Para añadir un ejercicio con figura: agrégalo al catálogo y asígnale un movimiento en `MAP` (js/poses.js).
Al publicar, sube la versión de `CACHE` en `sw.js`.

## Limitaciones conocidas

- Las fotos se guardan para comparar; la app no las interpreta.
- El repositorio es público: no guardes en él datos personales. Los tuyos viven solo en el teléfono.
- La "sincronización" es el despliegue de la versión (GitHub Pages) y el respaldo JSON; no hay sincronización automática de datos entre dispositivos.
- Las estimaciones de peso a bajar usan un ritmo orientativo de 0,5–0,8 kg/semana.
- Aviso: no ofrece recomendaciones médicas. Consulta a un profesional antes de iniciar o cambiar tu entrenamiento o alimentación.
