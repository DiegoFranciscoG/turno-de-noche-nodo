// Capítulo 7 · Humo en la sala
// Aprende: detección temprana, cuándo no usar el paro de emergencia, aislar un solo circuito y
// salir primero (R-C07, S-05); agentes limpios (R-F01, R-F02).
// Entradas: handover, smoke_alarm, isolate_circuit y closing. Convenciones: docs/guion.md.

// El juego escribe aquí el circuito del equipo escondido (depende de la semilla).
VAR circuito = "C7-B"

-> handover

=== handover ===
# fondo: noc
# musica: tension_baja
# voz: presencial
ROSA: Hoy repasamos el protocolo de incendio. Ojalá no lo necesites.
- (pregunta_deteccion)
ROSA: La sala tiene detección temprana: aspira el aire y avisa antes de que se vea el humo. ¿Para qué sirve avisar tan temprano?
* [Para descargar el agente de una vez]
    ROSA: El agente es para cuando hay fuego de verdad. Avisar antes sirve para otra cosa. ¿Qué puedes hacer mientras todavía no hay llama?
    -> pregunta_deteccion
* [Para actuar mientras se puede aislar el equipo]
    ROSA: Eso. Si llegas a tiempo, apagas un solo equipo y no toda la sala.
-
ROSA: El agente de la sala es un agente limpio: no deja residuos sobre los equipos. Pero antes de que se descargue, la gente ya tiene que estar afuera.
# entrega: leida
ROSA: Regla de oro: si ves llama o humo denso, sales, avisas y cierras la puerta. Nadie es héroe aquí.
-> END

=== smoke_alarm ===
# fondo: sala_computo
# musica: alarma
# mecanica: deteccion_humo
# voz: radio
WILSON: ¡Operador! Prealarma de humo en la fila C. Aquí Wilson, voy para allá. Usted no entre sin mí.
WILSON: Mire las cámaras primero: ¿se ve llama?
- (pregunta_epo)
WILSON: Sale un poco de humo del C7, sin llama. ¿Aprieta el paro de emergencia?
* [No todavía: aíslo solo el circuito del C7]
    WILSON: De ley. El paro es para cuando no queda otra. Vamos al tablero.
* [Sí, de una]
    WILSON: El paro apaga todos los equipos de la sala y el aire. El hospital se queda sin nada. ¿Hace falta apagar todo si el humo sale de un solo rack?
    -> pregunta_epo
-
WILSON: Si en algún momento ve llama, se olvida del tablero: sale y avisa.
-> END

=== isolate_circuit ===
# fondo: sala_electrica
# musica: tension_alta
# mecanica: aislar_circuito
# voz: radio
WILSON: Estoy en el tablero. Dígame cuál bajo. Solo uno, y el correcto.
- (pregunta_circuito)
WILSON: ¿Qué circuito alimenta lo que está echando humo?
* [El circuito A del C7]
    WILSON: El A alimenta los dos servidores del inventario, y esos están bien. ¿Cuál era el que consumía de más hace unos días?
    -> pregunta_circuito
* [El {circuito}]
    WILSON: Ese mismo. Bajando el {circuito}... listo. Se fue el ruido y ya no sale humo.
-
# fondo: sala_computo
# musica: revelacion
# voz: presencial
ROSA: Ya llegué. Abramos el panel atornillado del C7, con guantes y fotos de todo.
# pista: servidor_oculto
ROSA: Ahí está: un servidor que no existe en ningún inventario, lleno de tarjetas gráficas. Estaba minando criptomonedas con nuestra luz y nuestro aire.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: presencial
ROSA: Nadie toca ese equipo: es evidencia. Mañana armamos el informe con seguridad y con la jefatura.
ROSA: Y una cosa: no digas el nombre de nadie hasta que las pruebas lo digan.
-> END
