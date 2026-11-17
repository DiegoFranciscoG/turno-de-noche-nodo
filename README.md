# Turno de Noche — Nodo Tomebamba

Terror en 3D en el turno de noche de un centro de datos ficticio de Cuenca: vigilas las cámaras, cuidas la batería del UPS y cierras puertas mientras algo recorre el edificio. Para sobrevivir hay que aplicar lo que un estudiante de TI y TICs necesita saber: energía, enfriamiento, cableado, redes, gestión de cambios, respaldo y protocolo contra incendios.

![CI](https://github.com/DiegoFranciscoG/turno-de-noche-nodo/actions/workflows/ci.yml/badge.svg) ![Licencia](https://img.shields.io/badge/licencia-MIT-blue) ![Three.js](https://img.shields.io/badge/Three.js-r187-000000) ![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6) ![Estado](https://img.shields.io/badge/estado-fase%201%20%C2%B7%20prototipo-orange)

**Demo:** pendiente (se publicará en GitHub Pages en la fase 9). No hay cuentas ni registro.

> Ficción educativa con escenas de tensión y sustos repentinos (se pueden desactivar). No reemplaza la capacitación certificada. El trabajo eléctrico real solo lo hace personal calificado.

## Problema que resuelve
Las empresas no dejan entrar a estudiantes a una sala de cómputo, ni se puede provocar un corte de energía o una falla de enfriamiento para aprender. Se estudia con diapositivas y se llega al primer trabajo sin haber tomado nunca una decisión bajo presión. Este juego convierte esas decisiones en la forma de sobrevivir a la noche, sin riesgo y sin entregar datos personales.

## Funcionalidades
Hechas (prototipos de la fase 1):
- **Noche 3D "El corte"**: NOC con dos puertas, cinco cámaras de seguridad con visión nocturna, batería del UPS con carga y autonomía en vivo, apagón con cerraduras liberadas y una figura original que recorre el edificio.
- La amenaza no se mueve mientras la miras en su cámara; su recorrido sale de una simulación con semilla (la misma semilla repite la noche).
- Sustos desactivables, opción de reducir movimiento, subtítulos de los sonidos importantes y control completo con teclado o botones.
- **Misión térmica de la fila C** (simulación lista; su versión 3D llega en la fase de interacción): baldosas perforadas, paneles ciegos y límite ASHRAE corregido por la altitud de Cuenca.
- **Guardado local con suma de verificación y migraciones**: si alguien edita el progreso, el juego lo detecta y empieza de cero sin romperse.

Planificadas: nueve noches, salir del NOC a hacer tareas en la sala, expediente técnico, tablero de evidencias, voces, música generativa y juego sin conexión. Ver [docs/plan.md](docs/plan.md).

## Arquitectura
```mermaid
flowchart LR
  DATA[data/*.json<br/>normas, noches, textos] -->|validado con Valibot| SIM[src/sim<br/>TypeScript puro y determinista]
  INK[story/*.ink] -->|compilado en el build| STORY[src/story]
  SIM --> CTRL[src/app<br/>controladores y estado]
  STORY --> CTRL
  CTRL --> VIEW3D[src/three<br/>Three.js: edificio, cámaras, figura]
  CTRL --> UI[src/ui<br/>HUD accesible en DOM]
  VIEW3D -. solo dibuja .-> CTRL
```

## Stack y por qué
| Capa | Tecnología | Motivo |
|---|---|---|
| Motor 3D | Three.js r187 | MIT, sin dependencias, liviano y con posprocesado incluido |
| Lenguaje y build | TypeScript 6.0 + Vite 8 | Tipado estricto y sitio estático para GitHub Pages |
| Simulación | TypeScript puro + Valibot | Determinista con semilla y validable con pruebas |
| Guion | ink + inkjs 2.4 | Los guionistas editan en Inky sin tocar código |
| Audio | Web Audio + ZzFX | Zumbido de 60 Hz, ventiladores y efectos sintetizados, sin archivos de terceros |
| Pruebas | Vitest, fast-check, Playwright, axe-core | Unitarias, por propiedades, de punta a punta y de accesibilidad |

## Modelo de datos
Ver [docs/modelo-datos.md](docs/modelo-datos.md), derivado de las fuentes en [docs/investigacion.md](docs/investigacion.md). La verificación de versiones, licencias y prototipos está en [docs/verificacion.md](docs/verificacion.md).

## Ejecutar en local
Requisitos: Node.js 26 LTS.
```bash
npm ci
npm run dev          # http://localhost:5173
```
Para probar en un celular de la misma red Wi-Fi:
```bash
npm run build
npm run preview:lan  # abre en el celular la dirección "Network" que muestra la consola
```
La imagen Docker con nginx llega en la fase 9.

## Variables de entorno
El juego no usa variables de entorno ni secretos (ver [.env.example](.env.example)).

## API
No aplica: el juego no tiene servidor ni API.

## Tests
```bash
npm test             # unitarias y por propiedades (Vitest + fast-check) con cobertura
npm run test:e2e     # Playwright: flujos, CSP, cero peticiones externas, accesibilidad y rendimiento
```

## Despliegue (gratis)
GitHub Pages con GitHub Actions (fase 9). Límites verificados: sitio publicado de máximo 1 GB y ancho de banda blando de 100 GB al mes.

## Seguridad aplicada
- Sin servidor, cuentas, analítica ni cookies.
- CSP en etiqueta `meta`: solo recursos del propio origen, sin código en línea ni `eval`.
- Texturas y geometría generadas en código; sin CDN externos; dependencias con versión exacta.
- Escaneo de secretos con gitleaks. Detalle en [SECURITY.md](SECURITY.md).

## Decisiones técnicas
- **Three.js en lugar de Babylon.js o Unity**: escenas en código y probables, paquete liviano (150 KB comprimido en el prototipo) y despliegue estático.
- **Simulación separada del 3D**: las reglas de la noche viven en `src/sim` y se prueban sin navegador; la vista solo dibuja.
- **Paso fijo de 0,1 s**: el resultado no depende de los FPS del dispositivo.
- **Resolución adaptativa**: si el equipo no sostiene los cuadros por segundo, baja la resolución interna.
- **TypeScript 6.0 y no 7.0**: typescript-eslint 8.73 solo admite TypeScript menor a 6.1.

## Roadmap
- [x] Fase 1: verificación de versiones, licencias y normas; prototipos 2D y 3D.
- [x] D2: CI con GitHub Actions, Dependabot, guardado versionado; se retira el prototipo 2D.
- [ ] Fases 2 a 10: ver [docs/plan.md](docs/plan.md).

## Fuentes de datos y licencias
- Rangos térmicos: ASHRAE TC 9.9, *Thermal Guidelines for Data Processing Environments*, 5.ª ed. (2021); valores citados con palabras propias.
- Infraestructura: ANSI/TIA-942-C (2024). Gestión de servicios: ITIL® (Version 5); ITIL® es marca registrada de AXELOS Limited (grupo PeopleCert).
- Fuentes tipográficas: Atkinson Hyperlegible Next y JetBrains Mono (SIL OFL 1.1).
- Lista completa con enlaces y fechas en [docs/investigacion.md](docs/investigacion.md).

## Autor
**Diego Francisco Granda Zhingre** · [GitHub](https://github.com/DiegoFranciscoG) · LinkedIn (enlace pendiente)
