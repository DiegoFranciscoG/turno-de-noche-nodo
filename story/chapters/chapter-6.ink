// Capítulo 6 · Respaldo de medianoche
// Aprende: RPO y RTO (R-B02), regla 3-2-1 (R-B01), copias fuera de línea, la sincronización que
// copia también el daño y la prueba de restauración (R-C06).
// Entradas: handover, backup_strategy, restore_test y closing. Convenciones: docs/guion.md.

// El juego escribe aquí los valores de la partida (dependen de la semilla).
VAR rpo = "una hora"
VAR rto = "cuatro horas"
VAR puerto_oculto = "22"

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: El hospital nos dio sus números: puede perder como máximo {rpo} de datos y estar sin servicio como máximo {rto}.
- (pregunta_rpo)
ROSA: ¿Cuál de esos dos números es el RPO?
* [{rpo} de datos]
    ROSA: Eso. El RPO dice hasta qué momento tienes que poder recuperar los datos. El RTO, cuánto puedes tardar en volver a dar servicio.
* [{rto} sin servicio]
    ROSA: Ese dice cuánto tiempo puede estar caído el servicio. El otro habla de datos. ¿Cuál dice cuántos datos se pueden perder?
    -> pregunta_rpo
-
# entrega: leida
ROSA: Hoy vas a probar que nuestros respaldos sirven de verdad. Un respaldo que nunca restauraste es una promesa, no un respaldo.
-> END

=== backup_strategy ===
# fondo: noc
# musica: tension_baja
# mecanica: estrategia_respaldo
# voz: chat
ANDRES: Te escribo desde el chat. La tarea que nadie aprobó borra cada noche unas bitácoras del servidor de respaldo. Y la copia de la nube se sincroniza sola con ese servidor.
- (pregunta_nube)
ANDRES: Si la nube se sincroniza sola, ¿te protege cuando alguien borra las bitácoras?
* [Sí: la nube guarda todo]
    ANDRES: La nube guarda lo que le mandan. Si el servidor dice "esto ya no existe", ¿qué le manda a la nube?
    -> pregunta_nube
* [No: el borrado también se sincroniza]
    ANDRES: Exacto. Lo dañado se copia igual de rápido que lo bueno. Por eso hace falta una copia fuera de línea, desconectada.
- (pregunta_321)
ANDRES: Con la regla 3-2-1 en la mano, ¿qué copia nos salva hoy?
* [La cinta semanal, guardada fuera del edificio]
    ANDRES: Eso: otro medio, fuera del sitio y desconectada. La tarea no la pudo tocar porque no estaba conectada a nada.
* [Otra copia en el mismo disco]
    ANDRES: Si alguien borra o se daña ese disco, se van todas juntas. La regla habla de copias, medios y lugares. ¿Cuál cumple las tres cosas?
    -> pregunta_321
-
ANDRES: Pide la cinta a la otra sede. Y no le digas a nadie que te recomendé una cinta: tengo una reputación.
-> END

=== restore_test ===
# fondo: noc
# musica: tension_alta
# mecanica: restauracion
# voz: radio
ROSA: Llegó la cinta. Restaura las bitácoras en el servidor de pruebas y mide cuánto tardas: tienes {rto}.
- (pregunta_prueba)
ROSA: ¿Por qué restaurar en el servidor de pruebas y no encima del original?
* [Para ir más rápido]
    ROSA: No es por velocidad. ¿Qué pasaría con lo que hay ahora en el original si la restauración sale mal?
    -> pregunta_prueba
* [Para no dañar el original si algo sale mal]
    ROSA: Eso. Y porque lo que hay ahora en el original también es evidencia: no se pisa.
-
# pista: bitacoras_en_cinta
ROSA: Mira esto: la cinta tiene las bitácoras completas. Cada noche, desde hace tres semanas, la tarea borraba lo mismo: los registros del puerto {puerto_oculto}.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. La cinta que nadie quería cambiar porque "ya hay nube" nos salvó la evidencia. Que no se te olvide.
ROSA: Mañana entro temprano. El C7 tiene un panel atornillado que no es nuestro, y ya es hora de abrirlo.
-> END
