# Política de seguridad

## Reportar una vulnerabilidad
No abras un issue público. Escríbeme por GitHub (perfil DiegoFranciscoG) con los pasos para reproducir el problema. Respondo en un máximo de 7 días.

## Modelo de amenazas (resumen)
Turno de Noche es un juego estático que corre por completo en el navegador. No tiene servidor, cuentas, analítica ni cookies, así que no guarda datos personales que se puedan robar. Todo código que llega al navegador puede modificarse; por eso la defensa es de diseño: hacer trampa no da ninguna ventaja y no hay nada que robar.

## Prácticas aplicadas
- **Sin datos personales**: el progreso se guarda solo en el dispositivo (localStorage) y no contiene información personal.
- **Política de seguridad de contenido (CSP)** en una etiqueta `meta` del build de producción: el juego solo carga recursos de su propio origen y no puede conectarse a otros dominios.
- **Sin CDN externos**: fuentes, scripts y recursos se sirven desde el propio sitio.
- **Dependencias con versión exacta** (sin rangos) y revisión periódica de vulnerabilidades.
- **Escaneo de secretos** con gitleaks (configuración en `.gitleaks.toml`).
- **Validación por simulación**: el juego no guarda claves de respuesta; verifica el estado del sistema simulado.

## Planificado (fase 9)
- Dependabot y CodeQL en el repositorio.
- Suma de verificación del guardado para detectar ediciones manuales.
- Cabeceras de seguridad completas en la imagen Docker local (incluida `frame-ancestors`, que no funciona en una etiqueta `meta`).
