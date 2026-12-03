// Capítulo 5 · Cambio sin permiso
// Aprende: incidente o cambio (R-G01), prioridad por impacto y urgencia (S-04), relojes
// sincronizados para ordenar bitácoras y registro de cambios (R-C05).
// Entradas: handover, ticket_triage, timeline, timeline_done, change_review, change_review_done
// y closing. Convenciones: docs/guion.md.

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: Hoy no hay que correr: hay que ordenar. Primero, una pregunta.
- (pregunta_incidente)
ROSA: Se cae el correo del hospital. ¿Eso es un incidente o un cambio?
* [Un incidente: se interrumpió un servicio]
    ROSA: Eso. Y si para arreglarlo Andrés quiere reiniciar un switch, ese reinicio sí es un cambio: necesita aprobación.
* [Un cambio]
    ROSA: Un cambio es algo que alguien decide hacer, con permiso. ¿Alguien decidió que se cayera el correo?
    -> pregunta_incidente
-
# entrega: leida
ROSA: Hoy vas a leer las bitácoras de la puerta, del switch y del servidor de respaldo. Todo lo que pasó anoche.
-> END

=== ticket_triage ===
# fondo: noc
# musica: rutina
# mecanica: clasificar_tickets
# voz: radio
ROSA: Clasifica los tickets de la mañana con la matriz: impacto por urgencia. Están en las tareas del monitor.
- (pregunta_prioridad)
ROSA: Si uno es más rápido de arreglar y otro afecta a más gente, ¿cuál va primero?
* [El más rápido: así se despeja la lista]
    ROSA: Lo rápido no es lo importante. ¿A cuánta gente afecta cada uno y qué tan urgente es para ellos?
    -> pregunta_prioridad
* [El que afecta a más gente y es urgente]
    ROSA: Bien. Impacto alto y urgencia alta: prioridad alta.
-
ROSA: La prioridad no se elige a ojo: sale de la matriz. Así dos operadores deciden lo mismo.
-> END

=== timeline ===
# fondo: noc
# musica: tension_baja
# mecanica: linea_tiempo
# voz: radio
ROSA: Arma la línea de tiempo de anoche con las bitácoras de la puerta, del switch y del servidor de respaldo.
- (pregunta_relojes)
ROSA: Cada bitácora trae su hora. ¿Puedes ponerlas en orden así nomás?
* [Solo si los relojes están sincronizados]
    ROSA: Eso. Por eso todos los equipos toman la hora del mismo servidor con NTP. Revisa que estén sincronizados.
* [Sí, las horas están escritas]
    ROSA: Cada equipo escribe la hora de su propio reloj. ¿Y si uno anda adelantado? ¿Qué tendría que ser cierto para compararlas?
    -> pregunta_relojes
-
-> END

=== timeline_done ===
# fondo: noc
# musica: tension_alta
# voz: radio
# pista: tarjeta_0213
ROSA: Sincronizados. Entonces: a las dos y trece la tarjeta cero dos trece abrió la sala de cómputo, y tres minutos después apareció el equipo sin registro en el puerto fantasma.
-> END

=== change_review ===
# fondo: noc
# musica: tension_alta
# mecanica: revision_cambios
# voz: radio
ROSA: Ahora busca en el registro de cambios si alguien aprobó algo para anoche.
-> END

=== change_review_done ===
# fondo: noc
# musica: tension_alta
# voz: radio
# pista: tarea_sin_aprobar
ROSA: Nada aprobado para eso. La tarea programada del servidor de respaldo se creó a las dos y media y nadie la pidió.
CARMEN: Operador, aquí Carmen. La cero dos trece es la tarjeta de Mauricio, el de climatización. Pero esa noche nadie firmó el libro. Yo no lo vi entrar.
- (pregunta_acusar)
ROSA: ¿Llamamos a Mauricio y le decimos que sabemos que fue él?
* [Sí, ya está claro]
    ROSA: ¿Claro? Sabemos que su tarjeta abrió la puerta. ¿Sabemos quién la tenía en la mano? ¿Qué nos falta?
    -> pregunta_acusar
* [No: primero junto más pruebas]
    ROSA: Eso. Una sospecha no es una prueba. Las pruebas se juntan con procedimiento y se entregan a seguridad.
-
ROSA: Anota todo con la hora exacta y la fuente de cada dato.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Una tarjeta de madrugada sin orden de trabajo y una tarea que nadie aprobó. Ya tienes la mitad de la historia.
ROSA: Mañana revisamos qué borra esa tarea. Me huele a que no quiere que veamos algo.
-> END
