# Verificación de la fase 1

Fecha: 17 de noviembre de 2026. Las fuentes (F-xx) están en [investigacion.md](investigacion.md).

## a) Versiones exactas
Todas las dependencias se instalan con versión exacta (`save-exact`), sin rangos. `npm audit`: 0 vulnerabilidades.

| Paquete | Versión | Publicada | Licencia | Fuente | Nota |
|---|---|---|---|---|---|
| three | 0.187.0 (r187) | 30-oct-2026 | MIT | F47 | Motor 3D tras el giro a terror |
| phaser | 4.2.1 | 9-jul-2026 | MIT | F01, F02 | Solo en el prototipo 2D; se retira en D2 |
| inkjs | 2.4.0 | 17-feb-2026 | MIT | F03 | Compila el guion durante el build |
| Inky (editor) | 0.15.2 | 5-may-2026 | MIT | F05 | Herramienta del guionista; no se distribuye |
| vite | 8.3.8 | 11-nov-2026 | MIT | F06 | Build de dos páginas con `rolldownOptions` |
| typescript | 6.0.3 | 16-abr-2026 | Apache-2.0 | F07 | 7.0.2 existe, pero typescript-eslint no la admite |
| tone | 15.1.22 (estable) | 27-abr-2025 | MIT | F08 | Para la música de la fase 8; las 15.5.x son de desarrollo |
| zzfx | 1.4.0 | 1-oct-2026 | MIT | F09 | Efectos de sonido |
| vite-plugin-pwa | 2.0.0 | 3-oct-2026 | MIT | F10 | Para la fase 9; registrar con `injectRegister: 'script'` |
| valibot | 1.5.0 | 9-sep-2026 | MIT | F12 | Validación de todos los archivos de datos |
| vitest / @vitest/coverage-v8 | 5.1.0 | 2-nov-2026 | MIT | F13 | Requiere Node ^22.12, ^24 o ≥26 |
| @playwright/test | 1.65.1 | 13-nov-2026 | Apache-2.0 | F13 | En local usa el Chrome instalado |
| axe-core / @axe-core/playwright | 4.14.1 / 4.14.0 | nov / oct 2026 | MPL-2.0 | F13 | Solo desarrollo; no se distribuye |
| fast-check | 4.10.2 | 19-sep-2026 | MIT | F13 | Pruebas por propiedades |
| eslint / typescript-eslint / prettier | 10.15.0 / 8.73.0 / 3.10.1 | nov 2026 | MIT | F13 | — |
| Node.js recomendado | 26 LTS "Lithium" (26.13.1) | 10-nov-2026 | MIT | F14 | **Tu equipo tiene 25.0.0, sin soporte desde junio de 2026** |

## b) Kokoro-82M (voces)
- Licencia de los pesos: Apache-2.0; entrenado con audio permisivo; los datos CC BY usados son japoneses y franceses, no españoles (F15).
- Voces en español: `ef_dora` (femenina), `em_alex` y `em_santa` (masculinas), con `lang_code='e'` y espeak-ng `es`. Kokoro no publica calificación de calidad para ellas (F16).
- Generación sin conexión: el paquete `kokoro` de PyPI exige Python < 3.13 y tu equipo tiene 3.13. Opción recomendada: `kokoro-onnx` 0.6.1 (MIT, admite 3.13, sin PyTorch) más espeak-ng (GPL-3.0, solo en tu computadora, no se distribuye). Salida final en MP3 mono (corrección 10 de investigacion.md).
- Hecho el 18-nov-2026, con tu permiso: se descargó la versión int8 del modelo (88 MB) y las voces (27 MB) desde F58 a una carpeta temporal fuera del repositorio, se grabaron las 34 frases del turno 1 (1,5 MB en `public/voice/`) y el modelo no se distribuye. El SHA-256 de ambos archivos está en `tools/voces/README.md`.

## c) Licencias de arte y fuentes
| Recurso | Licencia | Fuente | Estado |
|---|---|---|---|
| Atkinson Hyperlegible Next | SIL OFL 1.1 | F20 | Reemplazada en el rediseño (nov-2026) por Cormorant Garamond y Jost (F55, F56) |
| JetBrains Mono | SIL OFL 1.1 | F21 | Reemplazada en el rediseño (nov-2026) |
| Kenney (UI Pack Sci-Fi y paquetes 3D) | CC0 | F22, F51 | Propuesto para la fase 8 |
| Poly Haven, ambientCG | CC0 | F49, F50 | Propuesto para materiales y HDRI de la fase 8 |
| Arte de los prototipos | Original del proyecto | — | Geometría y texturas generadas en código; sin imágenes externas |

## d) GitHub Pages y CSP por etiqueta `meta`
- Límites (F23): sitio publicado ≤ 1 GB, despliegue ≤ 10 min, 100 GB/mes de ancho de banda blando. El build actual pesa 2,2 MB.
- La CSP funciona con el build (verificado con pruebas automáticas):
  - El plugin `vite-plugins/csp.ts` la inserta en cada página justo después de `charset` y antes de cualquier script.
  - Ningún script ni estilo en línea; `assetsInlineLimit: 0` evita URIs `data:` de fuentes.
  - Three.js r187 y Phaser 4.2.1 funcionan sin `unsafe-eval` (en Phaser, los `eval` están comentados y `new Function` solo es un respaldo que nunca se ejecuta en navegadores actuales).
  - En ambas páginas: cero violaciones de CSP, cero peticiones a otros dominios y cero cookies.
- Limitación: `frame-ancestors` no funciona en `meta` (F24); se aplicará como cabecera en la imagen Docker de la fase 9.

## e) Fundamentos técnicos revisados
Detalle en las secciones 2 y 3 de [investigacion.md](investigacion.md). Correcciones al plan original:
1. Humedad ASHRAE 2021: 70 % (corrosión baja) o 50 % (alta), no 60 %.
2. TIA-942-C exige dos cables 6A para puntos de acceso inalámbricos y recomienda dos fibras; no "dos cables 6A recomendados" en general.
3. A 2550 m de altitud el límite para equipos A1 es 26,5 °C, no 27 °C.
4. ITIL® es marca registrada de AXELOS Limited (grupo PeopleCert); ITIL (Version 5) mantiene las 34 prácticas.

## f) Prototipos
| Prueba | Resultado |
|---|---|
| Unitarias y por propiedades (Vitest + fast-check) | 81 en verde; cobertura de `src/sim`: 96,7 % de sentencias, 92,8 % de ramas, 100 % de funciones |
| Determinismo (T-01) | Misma semilla, mismo escenario y misma noche |
| Toda semilla resoluble (T-02, versión prototipo) | 300 semillas al azar en cada ejecución |
| Guion ink (T-05, versión prototipo) | Compila sin advertencias; todos los caminos terminan |
| Misión térmica 2D de punta a punta | Se completa con semilla fija usando solo los controles accesibles; la pista del C7 aparece |
| Noche 3D de punta a punta | Arranca, cambia cámaras, la carga del UPS sube con cada sistema, la noche termina y se puede repetir la semilla |
| Seguridad (T-06, T-07) | Sin peticiones externas, sin cookies, sin violaciones de CSP en ambas páginas |
| Accesibilidad (T-10, parcial) | axe-core sin violaciones graves en las interfaces 2D y 3D; navegación con teclado |
| Rendimiento (T-11, aproximado) | Ver tabla siguiente |

| Página | JS (comprimido) | Descarga inicial | FPS con CPU 4× más lenta (mediana de 3 ventanas de 2 s) |
|---|---|---|---|
| Noche 3D (`index.html`) | 148 KB | 0,66 MB | 50,8 (50,0 / 52,3 / 50,8): cumple la meta de 50 |
| Misión térmica 2D (`fila-c.html`) | 396 KB | 1,6 MB | 48,8 (corridas anteriores: 52 a 57) |

Batería de punta a punta: 26 pruebas funcionales en verde en perfil de celular (Pixel 7 horizontal) y escritorio, más las 2 de rendimiento. Optimizaciones que llevaron la noche 3D de 42,6 a 50,8 FPS: matrices calculadas una sola vez para el edificio estático, HUD que solo toca el DOM cuando cambia un valor y resolución adaptativa.

Limitaciones honestas:
- No probé en un celular físico: la medición limita la CPU de este portátil (GPU Intel Iris Xe), pero no la GPU. Entre corridas la cifra varía unos ±7 FPS; por eso la prueba automática solo falla bajo 35 FPS (piso contra regresiones) y la meta de 50 se confirma en Android de gama media y en iPhone en D20.
- El service worker (juego sin conexión) no funciona por HTTP en la red local; se probará con HTTPS en la fase 9.

### Cómo abrirlo en tu celular Android
1. Instala Node.js 26 LTS en tu computadora.
2. En la carpeta del proyecto ejecuta `npm ci`, luego `npm run build` y por último `npm run preview:lan`.
3. Windows preguntará si permites a Node.js usar la red: acepta solo en redes privadas.
4. Con el celular en la misma Wi-Fi, abre la dirección "Network" que muestra la consola (por ejemplo `http://192.168.1.20:4173`). Gira el teléfono en horizontal.
