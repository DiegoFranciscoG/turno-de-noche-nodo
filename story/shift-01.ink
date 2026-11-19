// Turno 1 · El corte
// Un nudo por misión (mismo id que en data/shifts/shift-01.json, con "_" en vez de "-").
// El juego salta al nudo cuando empieza la misión; el reloj del turno se detiene mientras se lee.
// Etiquetas que entiende el juego:  # entrega: leida  → cumple el paso "Escucha la entrega de turno".

// El juego escribe aquí el límite calculado con ASHRAE y la altitud del Nodo.
VAR limite_max = "26,5"

-> handover

=== handover ===
ROSA: Llegas justo. Vengo de toda la noche y mi bus sale en diez minutos: te dejo el turno.
ROSA: Cinco cosas en la hoja: la ronda de temperatura, el respaldo de la madrugada y lo que surja. Lo de siempre.
- (preguntas)
* [¿Algo raro en la fila C?]
    ROSA: El C7 calienta más de lo que dice el inventario. Mauricio, el de climatización, estuvo ahí en la tarde.
    ROSA: Mide en la entrada de los servidores, no atrás. Aquí arriba, a 2550 metros, el límite es {limite_max} °C.
    -> preguntas
* [¿Y la energía?]
    ROSA: Don Wilson le hizo mantenimiento al ATS la semana pasada. Desde entonces no hemos tenido cortes, gracias a Dios.
    -> preguntas
* [¿Algo más que deba saber?]
    ROSA: La copia en la nube falló anoche; Andrés cree que el servidor de respaldo se quedó sin red.
    ROSA: Y... los guardias dicen que en la CAM 1 se ve a alguien en la sala de cómputo de madrugada. Será un reflejo.
    -> preguntas
* [Recibo el turno]
    -> recibido

= recibido
# entrega: leida
ROSA: Revisa las cinco cámaras antes de acomodarte. Y no dejes que se te acumulen las tareas: cuando aquí se descuida algo, el edificio se pone oscuro y raro.
-> END

=== cooling_round ===
HOSPITAL: Nodo, buenas noches. Del laboratorio del hospital reportan que dos servidores van lentos. ¿Pasa algo con la fila C?
HOSPITAL: Si un servidor se calienta demasiado, baja su velocidad para protegerse. Por favor revisen.
-> END

=== utility_outage ===
WILSON: ¿Aló? ¡Se fue la luz en todo el sector!
WILSON: Si el generador no arrancó es culpa mía: después de la prueba dejé el ATS en MANUAL. Así no transfiere solo.
WILSON: El UPS aguanta lo que le dure la batería. Baja lo que no sea crítico y pon el ATS en AUTO. ¡Rápido!
-> END

=== backup_check ===
ANDRES: Te escribo por el chat del NOC: la copia en la nube falló porque el servidor de respaldo se quedó sin red. Creo que se soltó el cable en el rack D3.
ANDRES: Reconéctalo y reintenta la copia desde la consola de respaldos. Sin la copia de afuera, un incendio aquí se lleva todo.
-> END

=== badge_0213 ===
CARMEN: Operador, aquí Carmen, en la garita. El sistema dice que la tarjeta 0213 abrió la sala de cómputo.
CARMEN: Esa tarjeta es de un contratista... y yo no he visto entrar a nadie. Revise la bitácora de accesos y registre el incidente.
-> END

=== dawn ===
ROSA: Ya volví. Leí tu bitácora: el corte, la copia, la tarjeta 0213.
ROSA: Ese panel atornillado del C7 no lo puso nadie de nosotros. Esta noche lo abrimos juntos.
-> END
