# Investigación y fuentes

Consulta realizada el 17 de noviembre de 2026. Las normas técnicas se citan con palabras propias: no se copia su texto (ASHRAE, TIA, ISO, NFPA e ITIL tienen derechos de autor). Las versiones de herramientas y las ediciones de normas cambian; antes de depender de un dato, se confirma en su fuente.

Convención: **F-xx** = fuente, **R-xx** = regla derivada que usa el juego, **S-xx** = supuesto no verificado (pendiente de fuente o de revisión docente).

## 1. Fuentes

| # | Fuente (oficial / confiable) | URL | Consultada | Qué se tomó de aquí |
|---|---|---|---|---|
| F01 | Registro npm — `phaser` | https://www.npmjs.com/package/phaser | 2026-11-17 | Última estable 4.2.1 (9-jul-2026), licencia MIT, una sola dependencia (`eventemitter3`) |
| F02 | Release oficial Phaser v4.2.1 | https://github.com/phaserjs/phaser/releases/tag/v4.2.1 | 2026-11-17 | Fecha y alcance de la versión (correcciones de stencil y framebuffers) |
| F03 | Repositorio y README de inkjs | https://github.com/y-lohse/inkjs | 2026-11-17 | inkjs 2.4.0 (17-feb-2026), MIT, sin dependencias; incluye compilador (`inkjs/full`, `Compiler`); tabla de compatibilidad oficial hasta ink 1.2.0 ↔ inkjs 2.3.0 |
| F04 | Releases de ink (inkle) | https://github.com/inkle/ink/releases | 2026-11-17 | ink 1.2.1 (5-may-2026), MIT |
| F05 | Releases y README de Inky | https://github.com/inkle/inky/releases | 2026-11-17 | Inky 0.15.2 (5-may-2026), MIT; editor gratuito para escribir el guión |
| F06 | Registro npm — `vite` | https://www.npmjs.com/package/vite | 2026-11-17 | Vite 8.3.8 (11-nov-2026), MIT; requiere Node ^20.19 o ≥22.12 |
| F07 | Registro npm — `typescript` y `typescript-eslint` | https://www.npmjs.com/package/typescript-eslint | 2026-11-17 | Existe TypeScript 7.0.2 (8-jul-2026), pero typescript-eslint 8.73.0 exige TypeScript ≥4.8.4 y <6.1.0; la estable compatible es 6.0.3 |
| F08 | Registro npm — `tone` | https://www.npmjs.com/package/tone | 2026-11-17 | Estable (etiqueta `latest`): 15.1.22, MIT. Las 15.5.x están bajo la etiqueta `next` (compilaciones de desarrollo) |
| F09 | Registro npm — `zzfx` | https://www.npmjs.com/package/zzfx | 2026-11-17 | ZzFX 1.4.0 (1-oct-2026), MIT, sin dependencias |
| F10 | Release de vite-plugin-pwa v2.0.0 | https://github.com/vite-pwa/vite-plugin-pwa/releases/tag/v2.0.0 | 2026-11-17 | 2.0.0 (3-oct-2026), MIT; admite Vite 8 como dependencia par; Node ≥20.19 |
| F11 | Documentación de vite-plugin-pwa: registro del service worker | https://vite-pwa-org.netlify.app/guide/register-service-worker | 2026-11-17 | Modos `inline`, `script`, `script-defer` y manual; el modo `inline` inserta un script en línea |
| F12 | Registro npm — `valibot` | https://www.npmjs.com/package/valibot | 2026-11-17 | Valibot 1.5.0 (9-sep-2026), MIT, sin dependencias |
| F13 | Registro npm — herramientas de prueba y calidad | https://www.npmjs.com/package/vitest | 2026-11-17 | Vitest 5.1.0 (Node ^22.12, ^24 o ≥26), @vitest/coverage-v8 5.1.0, fast-check 4.10.2, @playwright/test 1.65.1 (Apache-2.0), axe-core 4.14.1 y @axe-core/playwright 4.14.0 (MPL-2.0), ESLint 10.15.0, typescript-eslint 8.73.0, Prettier 3.10.1 |
| F14 | Calendario oficial de Node.js | https://github.com/nodejs/Release/blob/main/schedule.json | 2026-11-17 | Node 25 sin soporte desde el 1-jun-2026; Node 26 "Lithium" es LTS activo desde el 28-oct-2026; versión 26.13.1 (10-nov-2026, parche de seguridad) según https://nodejs.org/dist/index.json |
| F15 | Ficha del modelo Kokoro-82M | https://huggingface.co/hexgrad/Kokoro-82M | 2026-11-17 | Pesos con licencia Apache-2.0; v1.0 del 27-ene-2025; entrenado con audio permisivo; los datos CC BY usados son solo japoneses y franceses |
| F16 | Lista de voces de Kokoro (VOICES.md) | https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md | 2026-11-17 | Español: `lang_code='e'` con espeak-ng `es`; voces `ef_dora` (F), `em_alex` (M) y `em_santa` (M); sin calificación de calidad publicada; el soporte de idiomas distintos al inglés puede ser limitado |
| F17 | PyPI — `kokoro` 0.9.4 | https://pypi.org/project/kokoro/ | 2026-11-17 | 5-abr-2025, Apache-2.0; exige Python ≥3.10 y <3.13; depende de PyTorch y misaki |
| F18 | Repositorio y PyPI — `kokoro-onnx` | https://github.com/thewh1teagle/kokoro-onnx | 2026-11-17 | 0.6.1 (19-ago-2026), MIT; Python ≥3.10 y <3.14; usa ONNX Runtime (sin PyTorch) |
| F19 | espeak-ng | https://github.com/espeak-ng/espeak-ng | 2026-11-17 | GPL-3.0; versión 1.52.0 (12-dic-2024); fonemizador que Kokoro necesita para español |
| F20 | Google Fonts — Atkinson Hyperlegible Next (METADATA.pb y OFL.txt) | https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext | 2026-11-17 | SIL Open Font License 1.1; autores: Braille Institute y otros; agregada el 7-ene-2025. Paquete `@fontsource/atkinson-hyperlegible-next` 5.3.0 (OFL-1.1) |
| F21 | JetBrains Mono | https://github.com/JetBrains/JetBrainsMono | 2026-11-17 | SIL OFL 1.1, versión 2.304. Paquete `@fontsource/jetbrains-mono` 5.3.0 (OFL-1.1) |
| F22 | Kenney — UI Pack Sci-Fi | https://kenney.nl/assets/ui-pack-sci-fi | 2026-11-17 | Licencia Creative Commons CC0 |
| F23 | GitHub Docs — límites de GitHub Pages | https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits | 2026-11-17 | Sitio publicado ≤1 GB; repositorio recomendado ≤1 GB; despliegue ≤10 min; ancho de banda blando de 100 GB/mes; no apto para comercio ni para transacciones sensibles |
| F24 | W3C — Content Security Policy Level 3 (Working Draft, 27-oct-2026), §3.3 | https://www.w3.org/TR/CSP3/#meta-element | 2026-11-17 | La CSP puede entregarse con `<meta http-equiv>`; ahí no funcionan `frame-ancestors`, `report-uri`, `sandbox` ni el modo Report-Only; la etiqueta debe ir lo antes posible en el documento |
| F25 | Documentación de Vite | https://vite.dev/config/build-options#build-assetsinlinelimit | 2026-11-17 | `build.assetsInlineLimit` vale 4096 B por defecto (incrusta recursos pequeños en base64) y 0 lo desactiva; para un sitio de proyecto en GitHub Pages, `base` debe ser `/<REPO>/` (https://vite.dev/guide/static-deploy#github-pages) |
| F26 | caniuse — formato Opus | https://caniuse.com/opus | 2026-11-17 | Safari iOS 26 y 27: soportado; Safari macOS: parcial (requiere macOS 15.4+); Chrome, Chrome Android, Firefox y Samsung Internet: soportado |
| F27 | ASHRAE TC 9.9 — Reference Card *2021 Equipment Thermal Guidelines for Data Processing Environments* (5.ª ed. revisada y ampliada, © 2021, 2024) | https://www.ashrae.org/file%20library/technical%20resources/bookstore/supplemental%20files/therm-gdlns-5th-r-e-refcard.pdf | 2026-11-17 | Rangos recomendados y permitidos por clase, clase H1, reducción por altitud y variación máxima de temperatura (reglas R-T01 a R-T07) |
| F28 | TIA — comunicado oficial de ANSI/TIA-942-C (9-may-2024) | https://tiaonline.org/press-release/tia-unveils-revision-c-of-the-global-data-center-infrastructure-standard/ | 2026-11-17 | Tercera revisión de la norma; reemplaza a TIA-942-B (2017); incorpora centros de datos edge, nuevos medios de cable, ancho mínimo de gabinetes y carga de piso |
| F29 | TIA — documento técnico *TIA-942-C Data Center Infrastructure Standard* (2024) | https://tiaonline.org/wp-content/uploads/2024/05/TIA-942-C-DC-infrastructure-stadard_TIA-white-paper.pdf | 2026-11-17 | Gabinetes ≥800 mm en MDA, HDA e IDA; ≥2 fibras recomendadas en horizontal y backbone; ≥2 cables cat. 6A o superior para puntos de acceso inalámbricos de alto rendimiento; SPE reconocido; niveles 1 a 4; alineación con ASHRAE 5.ª ed. (clase H1) |
| F30 | Accuris (distribuidor oficial de normas TIA) | https://store.accuristech.com/tia/products/preview/2902413 | 2026-11-17 | ANSI/TIA-942-C-2024 aprobada el 7-may-2024 (dato del resultado de búsqueda; la página no se leyó completa) |
| F31 | PeopleCert — *ITIL Version 5 explained* | https://www.peoplecert.org/news-and-announcements/itil-version-5-explained | 2026-11-17 | Lanzamiento gradual por módulos; ITIL 4 sigue disponible y las certificaciones existentes conservan su valor |
| F32 | PeopleCert — preguntas frecuentes de ITIL | https://www.peoplecert.org/help-and-support/faq-itil | 2026-11-17 | Las 34 prácticas de gestión "se mantienen en gran medida"; los módulos de Practice Manager incluyen Incident Management, Change Enablement, Service Configuration Management, Problem Management y Service Desk; los módulos de ITIL 4 se retiran el 31-dic-2027 |
| F33 | PeopleCert — declaraciones de reconocimiento | https://www.peoplecert.org/acknowledgements | 2026-11-17 | ITIL® es marca registrada de AXELOS Limited y se usa con su permiso (AXELOS pertenece al grupo PeopleCert) |
| F34 | 3M — comunicado del 20-dic-2022 | https://news.3m.com/2022-12-20-3M-to-Exit-PFAS-Manufacturing-by-the-End-of-2025 | 2026-11-17 | 3M deja de fabricar todos los fluoropolímeros, fluidos fluorados y aditivos PFAS a fines de 2025 |
| F35 | Fike — *3M Novec 1230 Discontinued: What Now?* | https://www.fike.com/knowledge-center/3m-novec-1230-discontinued-what-now/ | 2026-11-17 | FK-5-1-12 sigue fabricándose con la misma estructura química; alternativas: gases inertes IG-55, IG-541, IG-100 e IG-01 y agua nebulizada; los HFC (FM-200, FE-25) se reducen por la ley AIM de EE. UU. hasta 2036. Fuente de fabricante: se usa solo junto con F34 |
| F36 | NFPA 75, edición 2024 (página oficial) | https://www.nfpa.org/product/nfpa-75-standard/p0075code/nfpa-75-standard-for-the-fire-protection-of-information-technology-equipment-2024/7524 | 2026-11-17 | Edición vigente 2024 (dato del resultado de búsqueda; el texto normativo no se consultó) |
| F37 | RFC 1918 | https://www.rfc-editor.org/rfc/rfc1918 | 2026-11-17 | Rangos privados 10.0.0.0/8, 172.16.0.0/12 y 192.168.0.0/16 |
| F38 | RFC 5737 | https://www.rfc-editor.org/rfc/rfc5737 | 2026-11-17 | Rangos de documentación TEST-NET-1/2/3: 192.0.2.0/24, 198.51.100.0/24 y 203.0.113.0/24 |
| F39 | RFC 7042, §2.1 | https://www.rfc-editor.org/rfc/rfc7042 | 2026-11-17 | Bit "Local" (0x02) del primer octeto de una MAC: identificador administrado localmente, sin OUI de fabricante |
| F40 | NIST CSRC — glosario | https://csrc.nist.gov/glossary/term/recovery_point_objective | 2026-11-17 | Definiciones de RPO, RTO (https://csrc.nist.gov/glossary/term/recovery_time_objective) y cadena de custodia (https://csrc.nist.gov/glossary/term/chain_of_custody) |
| F41 | CISA — *Back Up Business Data* | https://www.cisa.gov/audiences/small-and-medium-businesses/secure-your-business/back-up-business-data | 2026-11-17 | Regla 3-2-1: tres copias, dos tipos de medio, una fuera del sitio |
| F42 | ISO/IEC 30134-2:2026 | https://www.iso.org/standard/30134-2 | 2026-11-17 | La edición vigente (2026) define la eficacia del uso de energía (PUE) como indicador clave (título y alcance; texto normativo de pago) |
| F43 | U.S. DOE — *Best Practices Guide for Energy-Efficient Data Center Design* (jul-2024) | https://www.energy.gov/sites/default/files/2024-07/best-practice-guide-data-center-design_0.pdf | 2026-11-17 | PUE = energía total de la instalación / energía de los equipos de TI; 1,0 es el ideal (dato del resultado de búsqueda; el PDF no se leyó completo) |
| F44 | Fluke Networks (fabricante de certificadores) y BICSI | https://www.flukenetworks.com/blog/cabling-chronicles/channel-permanent-link-patch-cords-mptl-e2e-oh-my | 2026-11-17 | Canal de cobre de hasta 100 m con enlace permanente de hasta 90 m más cordones; la longitud se reduce con temperatura alta y cordones delgados. Fuentes secundarias: el texto de TIA-568.2-D no se consultó |
| F45 | Gobierno del Ecuador — LOPDP | https://www.gob.ec/regulaciones/ley-organica-proteccion-datos-personales-0 | 2026-11-17 | Ley Orgánica de Protección de Datos Personales, Registro Oficial Suplemento 459 del 26-may-2021 (fecha confirmada en varias copias del texto) |
| F46 | Plan del proyecto (documento del autor, 17-nov-2026) | — | 2026-11-17 | Alcance, capítulos, mecánicas, pruebas T-01 a T-12 y fases |
| F47 | Registro npm y release r187 de Three.js | https://github.com/mrdoob/three.js/releases/tag/r187 | 2026-11-17 | Three.js 0.187.0 (30-oct-2026), MIT, sin dependencias; incluye posprocesado (EffectComposer, RenderPass, ShaderPass, OutputPass) en `three/addons`; `@types/three` 0.187.0 admite TypeScript 6.0 |
| F48 | Registro npm — `@babylonjs/core` y `postprocessing` | https://www.npmjs.com/package/@babylonjs/core | 2026-11-17 | Alternativas evaluadas: Babylon.js 9.37.0 (Apache-2.0, paquete mucho más pesado) y pmndrs/postprocessing 6.39.6 (licencia Zlib). Se descartan para mantener un solo motor ligero con licencia MIT |
| F49 | Poly Haven — licencia | https://polyhaven.com/license | 2026-11-17 | Todos sus modelos, texturas y HDRI son CC0 |
| F50 | ambientCG — licencia | https://docs.ambientcg.com/license/ | 2026-11-17 | Materiales y modelos con licencia Creative Commons CC0 1.0 Universal |
| F51 | Kenney — soporte | https://kenney.nl/support | 2026-11-17 | Todos los recursos de juego de sus páginas son de dominio público (CC0) |
| F52 | W3C — *Understanding SC 2.3.1: Three Flashes or Below Threshold* (WCAG 2.2) | https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html | 2026-11-17 | No más de tres destellos por segundo, o quedar bajo los umbrales de destello general y rojo; aplica a los sustos y luces del juego |
| F53 | Foro de three.js y guías técnicas sobre CSP con decodificadores WASM | https://discourse.threejs.org/t/how-to-set-content-security-policy-for-usegltfs/51398 | 2026-11-17 | DRACO y KTX2 compilan WebAssembly: con la CSP actual fallarían; harían falta `'wasm-unsafe-eval'` y workers. Fuentes no oficiales: por eso el prototipo no usa esos formatos |
| F54 | NFPA — respuestas a comentarios públicos de NFPA 110 (ciclo 2024, comité EPS-AAA) | https://docinfofiles.nfpa.org/files/AboutTheCodes/110/110_A2024_EPS_AAA_FD_PIResponses.pdf | 2026-11-17 | Tabla 4.1(b): un sistema "Tipo 10" restablece la energía en 10 s o menos. Si un UPS sostiene la carga crítica, no es obligatorio que el generador entre en menos de 10 s: la capacidad de las baterías fija cuánto tiempo hay para que entre |
| F55 | npm — paquete `@fontsource/cormorant-garamond` | https://www.npmjs.com/package/@fontsource/cormorant-garamond | 2026-11-18 | Versión 5.3.0, licencia SIL OFL 1.1 (metadatos del registro); títulos y voces del rediseño |
| F56 | npm — paquete `@fontsource/jost` | https://www.npmjs.com/package/@fontsource/jost | 2026-11-18 | Versión 5.3.0, licencia SIL OFL 1.1 (metadatos del registro); textos de la interfaz |
| F57 | W3C — *Web Speech API* (informe del grupo comunitario) | https://webaudio.github.io/web-speech-api/ | 2026-11-18 | `speechSynthesis` lee texto con las voces del navegador; cada voz indica si es local (`localService`). El juego prefiere voces locales: el texto no sale del equipo y funciona sin conexión. Desde que hay voces grabadas (F58) es solo el respaldo para frases sin grabación |
| F58 | kokoro-onnx — publicación `model-files-v1.0` | https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 | 2026-11-18 | `kokoro-v1.0.int8.onnx` (88 MB) y `voices-v1.0.bin` (27 MB) de Kokoro v1.0. La publicación no trae sumas de verificación: el SHA-256 de los archivos usados queda en `tools/voces/README.md` |
| F59 | caniuse — formato MP3 (datos del repositorio Fyrd/caniuse) | https://caniuse.com/mp3 | 2026-11-18 | Las versiones actuales de Chrome, Edge, Firefox, Safari (macOS e iOS), Chrome para Android y Samsung Internet reproducen MP3 |
| F60 | IETF — RFC 7938 *Use of BGP for Routing in Large-Scale Data Centers* (ago-2016), §3.2 | https://www.rfc-editor.org/rfc/rfc7938 | 2026-11-19 | La topología Clos plegada se conoce como red "Leaf and Spine": "spine" es la etapa central y "leaf" la de entrada y salida, donde se conectan los servidores; crece a lo ancho con switches iguales |
| F61 | IETF — RFC 5905 *Network Time Protocol Version 4* | https://www.rfc-editor.org/rfc/rfc5905 | 2026-11-19 | Protocolo estándar para sincronizar los relojes de los equipos de una red. El juego lo usa para enseñar que dos bitácoras solo se pueden ordenar juntas si sus relojes están sincronizados |
| F62 | IETF — RFC 950 *Internet Standard Subnetting Procedure* | https://www.rfc-editor.org/rfc/rfc950 | 2026-11-19 | Direcciones especiales: todo ceros significa "esta red" y todo unos, "todos los equipos" (difusión). Por eso en una /24 quedan 254 direcciones para equipos |
| F63 | Juniper Networks — documentación de Junos: *802.1Q VLAN IDs and Ethernet Interface Types* | https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/concept/ethernet-802-1q-vlan-id-by-interface-type.html | 2026-11-19 | El identificador de VLAN de 802.1Q tiene 12 bits; el 0 marca solo prioridad y el 4095 está reservado, así que las VLAN usables van de 1 a 4094 (coincide con los manuales de HP; el texto de IEEE 802.1Q no se consultó) |
| F64 | CISA — *#StopRansomware Guide* | https://www.cisa.gov/stopransomware/ransomware-guide | 2026-11-19 | Mantener respaldos fuera de línea y cifrados, y probar con regularidad que se pueden restaurar. Las copias automáticas en la nube pueden no bastar: si los archivos locales se dañan, se sincronizan y sobrescriben los buenos. La guía no pide explícitamente copias "inmutables" |
| F65 | ENERGY STAR (EPA y DOE) — *Manage Airflow for Cooling Efficiency* | https://www.energystar.gov/products/data_center_equipment/16-more-ways-cut-energy-waste-data-center/manage-airflow-cooling | 2026-11-19 | Los paneles ciegos tapan los espacios vacíos del rack para que el aire frío pase por los equipos y no por encima o por debajo; las estrategias principales son pasillo frío y caliente, contención y enfriamiento en fila |
| F66 | NHS England — *Using five whys to review a simple problem* (QSIR) y manual *Five whys* del Improvement Hub | https://www.england.nhs.uk/improvement-hub/wp-content/uploads/sites/44/2015/08/learning-handbook-five-whys.pdf | 2026-11-19 | Se pregunta "¿por qué?" una y otra vez; cinco es una regla práctica (pueden ser menos o más). Es una herramienta básica para problemas simples: sola no alcanza para investigar fallas de sistemas complejos |
| F67 | Fluke Networks (fabricante de certificadores) — *Twisted Pair Cabling and 10 Gigabit Cabling* | https://www.flukenetworks.com/expertise/learn-about/twisted-pair-cabling-and-10-gigabit-cabling | 2026-11-19 | Una certificación de cobre mide mapa de cableado, longitud, pérdida de inserción, NEXT y PS NEXT, retardo de propagación y diferencia de retardo. Es documentación del fabricante; los límites exactos de TIA-568.2-D no se consultaron |
| F68 | *Cabling Installation & Maintenance* — *A standards-based design in the data center* | https://cablinginstall.com/home/article/16467062/a-standardsbased-design-in-the-data-center | 2026-11-19 | Espacios de TIA-942: cuarto de entrada, MDA, HDA, ZDA (opcional) y EDA (filas de equipos). Revista del sector, fuente secundaria: refuerza S-02 sin el texto de la norma |
| F69 | AKCP y *Cabling Installation & Maintenance* sobre ANSI/TIA-606-D | https://www.akcp.com/2025/04/07/data-center-cable-labeling-standards/ | 2026-11-19 | 606-D (2021) pide un identificador único para cada componente administrado (cables, espacios, terminaciones) y un registro que lo describa; los gabinetes se ubican por coordenadas de la cuadrícula del piso. Fuentes secundarias (S-19) |
| F70 | *EC&M* — *Emergency Power Off Systems Explained* (NEC 645 y NFPA 75) | https://www.ecmweb.com/design/article/20903758/emergency-power-off-systems-explained | 2026-11-19 | El paro de emergencia (EPO) de una sala de TI corta la energía de los equipos de TI y del aire acondicionado dedicado de la sala. Revista del sector, fuente secundaria (S-05) |

## 2. Reglas derivadas

### 2.1 Ambiente térmico (F27)
| Regla | Contenido | Uso en el juego |
|---|---|---|
| R-T01 | Rango recomendado de temperatura de entrada de aire para las clases A1 a A4: 18 a 27 °C | Objetivo de la misión térmica |
| R-T02 | Humedad recomendada: punto de rocío entre −9 y 15 °C, con humedad relativa máxima de 70 % si la corrosión medida con cupones es baja (plata < 200 Å/mes y cobre < 300 Å/mes); si es mayor, 50 % o menos | Expediente y capítulo 1 (opcional) |
| R-T03 | Rangos permitidos de bulbo seco: A1 15–32 °C, A2 10–35 °C, A3 5–40 °C, A4 5–45 °C | Catálogo de clases |
| R-T04 | Clase H1 (alta densidad): recomendado 18–22 °C, permitido 15–25 °C | Equipos densos en capítulos avanzados |
| R-T05 | Reducción del máximo permitido por altitud sobre 900 m: A1 y A2 1 °C cada 300 m; A3 1 °C cada 175 m; A4 1 °C cada 125 m; H1 1 °C cada 500 m. Sobre 2400 m, el máximo reducido prevalece sobre el recomendado. Altitud máxima de operación: 3050 m | Cálculo del rango efectivo |
| R-T06 | Cambio de temperatura de entrada: no más de 20 °C en una hora ni 5 °C en 15 minutos (5 °C por hora para cintas) | Penalización al "bajar el aire de golpe" |
| R-T07 | Cálculo propio con R-T05 para el Nodo Tomebamba (2550 m, ver S-01): A1 → 32 − (2550 − 900) / 300 = 26,5 °C, rango efectivo 18–26,5 °C; A2 → 29,5 °C, sigue mandando 27 °C; H1 → 21,7 °C, rango efectivo 18–21,7 °C | Gancho didáctico local: en Cuenca la altura cambia el límite |

### 2.2 Infraestructura (F28, F29, F30, F44)
| Regla | Contenido | Uso |
|---|---|---|
| R-I01 | ANSI/TIA-942-C aprobada en mayo de 2024; reemplaza a 942-B (2017) | Expediente |
| R-I02 | Gabinetes de al menos 800 mm de ancho en las áreas que alojan switches: MDA, IDA y HDA | Capítulos 0 y 3 |
| R-I03 | Niveles de calificación: 1 Básico, 2 Redundante, 3 Mantenible concurrentemente, 4 Tolerante a fallas | Capítulos 0 y 2 |
| R-I04 | Mínimo dos cables categoría 6A o superior para puntos de acceso inalámbricos de alto rendimiento cuando se usa par trenzado | Capítulo 3 |
| R-I05 | Se recomiendan al menos dos fibras ópticas en cableado horizontal y backbone; SPE reconocido para horizontal | Capítulo 3 |
| R-I06 | Canal de cobre de hasta 100 m (enlace permanente de hasta 90 m) | Certificación de enlaces, capítulo 3 |

### 2.3 Energía (F42, F43)
| Regla | Contenido | Uso |
|---|---|---|
| R-E01 | PUE = energía total de la instalación / energía de TI; valor ideal 1,0 | Capítulo 2: penaliza "enfriar de más" |
| R-E02 | Con el UPS en batería, el tiempo disponible es energía restante ÷ carga; ese tiempo es el plazo real del incidente (F54) | Turno 1, misión "Corte de energía": el plazo es la autonomía, no un número fijo |
| R-E03 | Desconectar cargas no críticas alarga la autonomía; las cargas críticas (racks, climatización de precisión, red del NOC) nunca se desconectan | Tablero de la sala eléctrica |
| R-E04 | Un sistema de emergencia Tipo 10 entra en 10 s o menos (F54); si el ATS quedó en manual, el generador no toma la carga hasta que alguien lo pase a automático | Error de configuración que el jugador debe detectar |

### 2.4 Gestión de servicios (F31, F32, F33)
| Regla | Contenido | Uso |
|---|---|---|
| R-G01 | ITIL (Version 5) se lanza por módulos desde 2026; mantiene las 34 prácticas, entre ellas gestión de incidentes, habilitación de cambios, gestión de la configuración del servicio, gestión de problemas y mesa de servicio | Capítulo 5 |
| R-G02 | Mencionar "ITIL® es marca registrada de AXELOS Limited (grupo PeopleCert)" y no copiar su texto | Créditos y expediente |

### 2.5 Respaldo y evidencia (F40, F41)
| Regla | Contenido | Uso |
|---|---|---|
| R-B01 | Regla 3-2-1: tres copias, dos tipos de medio, una fuera del sitio | Capítulo 6 |
| R-B02 | RPO: punto en el tiempo al que deben recuperarse los datos. RTO: tiempo máximo en recuperación antes de afectar la misión del negocio | Capítulo 6 |
| R-B03 | Cadena de custodia: registrar quién manipula cada evidencia, cuándo y para qué | Capítulo 8 |

### 2.6 Incendio (F34, F35, F36)
| Regla | Contenido | Uso |
|---|---|---|
| R-F01 | Novec 1230 es la marca de 3M del compuesto FK-5-1-12; 3M salió de la fabricación de PFAS a fines de 2025, pero el compuesto sigue disponible de otros fabricantes | Capítulo 7 y expediente |
| R-F02 | Alternativas sin flúor: gases inertes IG-55, IG-541, IG-100 e IG-01 | Capítulo 7 |
| R-F03 | NFPA 75 vigente: edición 2024 | Referencia; detalles en S-05 |

### 2.7 Datos ficticios de red (F37, F38, F39)
| Regla | Contenido | Uso |
|---|---|---|
| R-N01 | Direcciones internas del juego solo en rangos privados (RFC 1918); ejemplos "de Internet" solo en rangos de documentación (RFC 5737) | Generador de red |
| R-N02 | Direcciones MAC con el bit local activo (primer octeto x2, x6, xA o xE): nunca identifican a un fabricante real | Generador de equipos |

### 2.8 Plataforma web (F11, F23, F24, F25, F26)
| Regla | Contenido | Uso |
|---|---|---|
| R-W01 | El sitio publicado debe pesar menos de 1 GB y desplegarse en menos de 10 minutos | Presupuesto de assets |
| R-W02 | CSP en etiqueta `meta`, como primer elemento después de `charset`; `frame-ancestors` no aplica por esa vía | Build de producción |
| R-W03 | `assetsInlineLimit: 0` para no generar URIs `data:` de fuentes o imágenes y mantener una CSP estricta | Configuración de Vite |
| R-W04 | Registrar el service worker con `injectRegister: 'script'` (archivo externo), nunca `inline` | Fase 9 (PWA) |
| R-W05 | Voces en Opus con respaldo AAC para Safari antiguos; Phaser elige el primer formato reproducible | Reemplazada en el turno 1 por MP3 (corrección 10) |

### 2.9 Juego de terror en 3D (F47 a F53)
| Regla | Contenido | Uso |
|---|---|---|
| R-3D01 | Motor 3D: Three.js r187 (MIT), con posprocesado de sus propios complementos | Noche 3D |
| R-3D02 | Geometría y texturas generadas en código; si se agregan modelos, solo glTF/GLB sin DRACO ni KTX2 (evita `'wasm-unsafe-eval'` en la CSP) y solo CC0 (Poly Haven, ambientCG, Kenney) registrados en `CREDITOS.md` | Arte de la fase 8 |
| R-3D03 | Luces y LED con cambios lentos (máximo 2 por segundo) y sin destellos rojos de pantalla completa; el susto es un solo corte, no un parpadeo | Seguridad visual |
| R-3D04 | Sustos repentinos desactivables antes de empezar; "reducir movimiento" quita temblor de cámara, parpadeos y estática | Accesibilidad |
| R-3D05 | Mecánicas del género (cámaras, energía limitada, amenaza que se acerca) con nombre, personajes, arte y sonido 100 % originales; nada tomado de otros juegos | Propiedad intelectual |
| R-3D06 | La autonomía del UPS se calcula como energía restante ÷ carga (horas) y la energía consumida como carga × tiempo | Noche 1 (aprendizaje) |

### 2.10 Privacidad (F45)
El juego no trata datos personales: no hay cuentas, formularios, analítica ni cookies. El progreso guardado en el dispositivo no identifica a nadie. Así se cumple la minimización de datos de la LOPDP por diseño.

### 2.11 Capítulos de la campaña (F27, F40, F41, F44, F60 a F70)
| Regla | Contenido | Capítulo |
|---|---|---|
| R-C01 | Al servidor le importa el aire de su entrada; los paneles ciegos evitan que el aire frío se escape sin pasar por los equipos (F27, F65) | 1 · Calor en la fila C |
| R-C02 | Autonomía = energía ÷ carga (R-E02); PUE = energía total ÷ energía de TI (R-E01); N+1 y 2N con la definición habitual (S-03) | 2 · El corte |
| R-C03 | Enlace permanente de cobre de hasta 90 m y canal de hasta 100 m (F44); la certificación mide mapa de cableado, longitud, pérdida de inserción y NEXT (F67); cada componente lleva identificador único y registro (F69, S-19) | 3 · Etiquetas cruzadas |
| R-C04 | Spine-leaf = Clos plegada (F60); VLAN usables de 1 a 4094 (F63); una /24 deja 254 direcciones para equipos (F62); una MAC con el bit local no trae fabricante (F39) | 4 · La VLAN fantasma |
| R-C05 | Las bitácoras de distintos equipos solo se ordenan juntas con relojes sincronizados (F61); incidente, cambio y configuración son prácticas distintas de ITIL (F32) | 5 · Cambio sin permiso |
| R-C06 | 3-2-1 (F41); RPO y RTO (F40); copias fuera de línea y pruebas de restauración; la sincronización automática puede copiar también el daño (F64) | 6 · Respaldo de medianoche |
| R-C07 | Detección temprana de humo; el EPO apaga todos los equipos de TI y el aire de la sala, así que primero se aísla solo el circuito afectado (F70, S-05); agentes limpios vigentes (F34, F35) | 7 · Humo en la sala |
| R-C08 | Cinco porqués como guía, no como regla (F66); cadena de custodia: registro cronológico de quién tuvo la evidencia (F40) | 8 · El informe |

## 3. Correcciones al plan original
1. **Humedad (F27)**: el plan dice "máximo 60 % de humedad relativa", que es el valor de la edición 2015. La 5.ª edición (2021) permite hasta 70 % si la corrosión medida es baja y pide 50 % o menos si es alta.
2. **Cableado (F29)**: el plan dice que TIA-942-C "recomienda al menos dos cables" de cobre 6A. El documento de TIA dice que **exige** dos cables 6A o superior **para puntos de acceso inalámbricos** de alto rendimiento y **recomienda** dos fibras en horizontal y backbone.
3. **Altitud (F27)**: el plan no considera la reducción por altitud. Cuenca supera los 2400 m, así que para equipos A1 el límite efectivo es cerca de 26,5 °C y no 27 °C.
4. **TypeScript (F07)**: la última versión es 7.0.2, pero typescript-eslint todavía no la admite; se usa 6.0.3.
5. **Node.js (F13, F14)**: el equipo de desarrollo tiene Node 25.0.0, sin soporte desde junio de 2026 y fuera del rango que admite Vitest 5. Se recomienda Node 26 LTS.
6. **Tone.js (F08)**: las versiones 15.5.x que aparecen en npm son compilaciones de desarrollo; la estable es 15.1.22.
7. **Kokoro (F15 a F19)**: el paquete `kokoro` de PyPI no funciona con Python 3.13 (la versión instalada). Opciones: `kokoro-onnx` 0.6.1 (MIT, admite 3.13) o un entorno con Python 3.12. espeak-ng (GPL-3.0) se usa solo en la máquina del desarrollador y no se distribuye. Las voces en español no tienen calificación de calidad publicada: hay que escucharlas antes de decidir.
8. **Marca ITIL (F33)**: la marca registrada figura a nombre de AXELOS Limited, del grupo PeopleCert.
9. **PUE (F42)**: ISO/IEC 30134-2 tiene edición 2026, que reemplaza a la de 2016.
10. **Formato de las voces (F26, F59)**: el plan pedía Opus con respaldo AAC. Las 34 frases del turno 1 se graban en MP3 mono: un solo archivo por frase que reproducen todos los navegadores actuales (F59), 1,5 MB en total. Opus se reconsidera si el audio crece en los turnos siguientes.

## 4. Supuestos (no verificados)
- **S-01** Altitud del Nodo Tomebamba = 2550 m. Para Cuenca encontré 2535–2560 m en fuentes secundarias, sin fuente oficial del GAD Municipal ni del IGM. Es un parámetro de datos, fácil de corregir.
- **S-02** Nombres de espacios sala de entrada, ZDA y EDA de TIA-942 (el texto normativo es de pago; MDA, IDA y HDA sí están verificados en F29). Una revista del sector los confirma (F68), sin ser la norma.
- **S-03** Definiciones de N, N+1 y 2N: el guion usa las habituales (N es lo necesario, N+1 suma un equipo de reserva, 2N duplica el sistema completo). Solo se encontraron fuentes secundarias, no el documento de Uptime Institute. La autonomía ya está verificada (R-E02).
- **S-04** Prioridad de incidentes como matriz impacto × urgencia: práctica habitual de gestión de servicios; la guía oficial de ITIL es de pago. Se verifica en la fase 6 o con revisión docente.
- **S-05** Protocolo contra incendios (paro de emergencia, desconexión de energía al descargar el agente, detección temprana): una revista del sector describe el EPO según NEC 645 y NFPA 75 (F70), pero el texto de NFPA 75 (2024) no se consultó. Requiere revisión docente.
- **S-06** Técnica de los cinco porqués: resuelto con la guía de NHS England (F66).
- **S-07** GitHub Pages no permite definir cabeceras HTTP propias: la documentación oficial no ofrece esa opción. Por eso la CSP va en `meta`.
- **S-08** Frecuencia (60 Hz) y tensiones nominales de la red eléctrica en Ecuador: se verifican con la entidad reguladora en la fase 2.
- **S-09** Copias inmutables como control frente a ransomware: CISA no las pide explícitamente (F64). El capítulo 6 usa copias fuera de línea, que sí recomienda.
- **S-11** Cerraduras magnéticas que se liberan al faltar la energía (diseño "a prueba de fallas" para la evacuación): se verifica con la norma de seguridad humana correspondiente en la fase 7.
- **S-12** Valores del UPS del nodo (5,6 kWh útiles y 5,6 kW de carga, es decir, 60 minutos de juego de autonomía): son didácticos, elegidos para que el corte se pueda resolver con calma; un UPS real de sala suele durar menos minutos. No describen un equipo real.
- **S-14** El generador del juego tarda 2 minutos de juego en tomar la carga después de pasar el ATS a automático. Es una simplificación que incluye el arranque y la verificación del operador; un sistema Tipo 10 real entra en 10 s (F54).
- **S-15** Tiempos de ejecución de los trabajos de respaldo y cargas por circuito del tablero: valores didácticos para el turno 1.
- **S-16** El UPS pita mientras está en batería y más seguido con poca autonomía: comportamiento habitual de estos equipos; el intervalo exacto (aquí 2 s y 1 s) depende del fabricante.
- **S-17** La bitácora de accesos, las tarjetas y sus titulares son ficticios; no representan a ninguna persona real (LOPDP).
- **S-18** Pronunciación de las voces en español (`ef_dora`, `em_alex`, `em_santa`): Kokoro no publica calificación de calidad para ellas (F16); se eligieron escuchándolas. Las voces son sintéticas y no imitan a ninguna persona real; conviene que un hablante nativo revise la pronunciación de siglas como UPS o ATS.
- **S-19** Detalles de ANSI/TIA-606-D (clases de administración, formato exacto de los identificadores): solo fuentes secundarias (F69). El guion se limita a "cada cable tiene un identificador único y un registro".
- **S-20** Repartir la carga entre los circuitos A y B para que uno solo aguante si el otro cae: práctica habitual sin fuente oficial consultada; el guion solo lo plantea como razonamiento ("si los dos van llenos, uno solo no alcanza").
- **S-21** El misterio (un servidor de minería escondido, un contratista, sus horarios) es ficción: ninguna persona ni empresa del juego existe.
- **S-13** Las cámaras de seguridad con infrarrojo hacen brillar las cintas reflectivas: efecto conocido de la retrorreflexión; se presenta como recurso visual, sin afirmación técnica en el expediente.
- **S-10** Compatibilidad entre Inky 0.15.2 (ink 1.2.1) e inkjs 2.4.0: la tabla oficial llega hasta ink 1.2.0 ↔ inkjs 2.3.0. Mitigación: el guión se compila durante el build con el compilador de inkjs 2.4.0, el mismo motor que lo ejecuta.
