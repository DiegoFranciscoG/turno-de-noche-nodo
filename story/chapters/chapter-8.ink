// Capítulo 8 · El informe
// Aprende: hechos y suposiciones, tablero de evidencias, cinco porqués como guía (R-C08), cadena
// de custodia y acciones correctivas que cambian el sistema, no a una persona.
// Entradas: handover, evidence_board, five_whys, chain_of_custody, report y closing.
// Convenciones: docs/guion.md. Cada # evidencia pone en el tablero una pista de los capítulos 0 a 7.

// El juego escribe aquí los valores de la partida (los mismos del capítulo 5).
VAR tarjeta = "0213"
VAR hora_tarjeta = "02:13"
VAR hora_mac = "02:16"

-> handover

=== handover ===
# fondo: sala_reuniones
# musica: calma
# voz: presencial
ROSA: Hoy no hay alarmas. Hoy hay un informe, y en la mesa están la jefatura y seguridad.
- (pregunta_hecho)
ROSA: "Mauricio instaló el servidor." ¿Eso, hasta ahora, es un hecho o una suposición?
* [Una suposición: falta unirla con pruebas]
    ROSA: Eso. Hechos son lo que medimos y registramos. Lo demás es hipótesis hasta que una prueba lo una.
* [Un hecho: es obvio]
    ROSA: Que algo parezca obvio no lo vuelve un hecho. ¿Qué prueba une a una persona con ese servidor?
    -> pregunta_hecho
-
# entrega: leida
ROSA: Pon cada pista en el tablero y únelas solo si una prueba las une.
-> END

=== evidence_board ===
# fondo: sala_reuniones
# musica: tension_baja
# mecanica: tablero_evidencias
# voz: presencial
ROSA: Vamos en orden. Cada uno lee su pista.
# evidencia: visitas_de_madrugada
CARMEN: El de climatización venía de madrugada "a ver el filtro". Yo lo anoté cada vez.
# evidencia: c7_calienta_vacio
ROSA: El C7 calentaba como si estuviera lleno, aunque el inventario decía casi vacío.
# evidencia: c7_circuito_b
WILSON: El circuito B del C7 consumía más de lo que sumaban sus servidores.
# evidencia: etiquetas_cambiadas
ANDRES: Dos etiquetas del C7 estaban cambiadas para que nadie siguiera el cable.
# evidencia: puerto_fuera_de_plano
ANDRES: Había un puerto conectado que no existía en el plano.
# evidencia: mac_sin_registro
ANDRES: En ese puerto, un equipo sin registro metido en la red de gestión.
# evidencia: tarjeta_0213
CARMEN: La tarjeta {tarjeta} abrió la sala a las {hora_tarjeta}, sin orden de trabajo y sin firma en el libro.
# evidencia: tarea_sin_aprobar
ROSA: Una tarea programada que nadie aprobó borraba registros cada noche.
# evidencia: bitacoras_en_cinta
ROSA: La cinta fuera de línea guardó lo que la tarea borraba.
# evidencia: servidor_oculto
WILSON: Y el servidor escondido, que echó humo por el circuito B.
- (pregunta_union)
ROSA: ¿Qué prueba une la tarjeta {tarjeta} con el servidor escondido?
* [Que Mauricio es de climatización]
    ROSA: Su oficio no prueba nada. Necesitamos horas y registros. ¿Qué pasó justo después de que se abrió la puerta?
    -> pregunta_union
* [El equipo apareció minutos después de abrir]
    ROSA: Eso. Puerta a las {hora_tarjeta}, equipo en la red a las {hora_mac}, con relojes sincronizados. Eso es una prueba, no una corazonada.
-
ROSA: Y la cinta muestra que los registros borrados eran justo los de ese puerto. Ya no es una casualidad.
-> END

=== five_whys ===
# fondo: sala_reuniones
# musica: calma
# mecanica: cinco_porques
# voz: presencial
ROSA: Ahora los porqués. ¿Por qué se calentó el C7? Porque había un servidor que nadie conocía.
ROSA: ¿Por qué nadie lo conocía? Porque no estaba en el inventario y las etiquetas estaban cambiadas.
- (pregunta_porque)
ROSA: ¿Y por qué pudo entrar alguien de madrugada a instalarlo?
* [Porque la tarjeta abría a cualquier hora]
    ROSA: Eso. Una tarjeta de contratista que abría sin orden de trabajo. Ahí hay algo que corregir en el sistema.
* [Porque Doña Carmen se descuidó]
    ROSA: Carmen anotó todo; fue ella la que nos avisó. Busca la causa en lo que el sistema permitía, no en una persona.
    -> pregunta_porque
- (pregunta_cinco)
ROSA: ¿Siempre hay que llegar exactamente a cinco porqués?
* [Sí, por eso se llama así]
    ROSA: El nombre es una guía. ¿Y si la causa aparece en el tercero? ¿Seguirías preguntando solo por cumplir?
    -> pregunta_cinco
* [No: cinco es una guía, pueden ser más o menos]
    ROSA: Eso. Y para algo tan grande no basta: por eso además juntamos evidencias.
-
ROSA: Anota la causa raíz: un acceso sin control y un inventario que nadie revisaba.
-> END

=== chain_of_custody ===
# fondo: sala_computo
# musica: tension_baja
# mecanica: cadena_custodia
# voz: presencial
CARMEN: Seguridad viene por el servidor. Antes de que salga de la sala, hay que empezar la cadena de custodia.
- (pregunta_custodia)
CARMEN: ¿Qué se anota cada vez que alguien recibe el equipo?
* [Quién lo tiene, desde cuándo y para qué]
    CARMEN: Así mismo. Fotos, etiqueta de evidencia y firma en cada entrega, en orden.
* [Solo quién se lo lleva al final]
    CARMEN: Si solo anoto al último, ¿cómo sé quién lo tuvo antes y si alguien lo abrió? Tiene que quedar todo el camino.
    -> pregunta_custodia
-
CARMEN: Si falta un paso, cualquiera puede decir que el equipo se cambió por el camino.
-> END

=== report ===
# fondo: sala_reuniones
# musica: calma
# mecanica: informe
# voz: presencial
ROSA: Último paso: el informe. Hechos, causa raíz y acciones para que no vuelva a pasar.
- (pregunta_accion)
ROSA: ¿Qué acción evita que se repita?
* [Cambiar al guardia de turno]
    ROSA: Carmen hizo bien su trabajo. Cambiar a una persona no cambia lo que el sistema permite. ¿Qué cambiarías en el sistema?
    -> pregunta_accion
* [Acceso solo con orden de trabajo e inventario revisado]
    ROSA: Eso. Y etiquetas verificadas, puertos sin uso apagados, copias fuera de línea y la detección de humo al día.
-
ROSA: Firma el informe. Lo que escribiste hoy se puede comprobar línea por línea.
-> END

=== closing ===
# fondo: noc
# musica: revelacion
# voz: presencial
ROSA: Seguridad confirmó lo demás: Mauricio instaló el servidor para minar con nuestra energía y nuestro enfriamiento. Esta mañana devolvió la tarjeta.
ROSA: Lo hiciste bien: con procedimientos y pruebas, no con sospechas. Así se trabaja aquí.
CARMEN: Y el técnico sin rostro de la CAM 1 era él, con su gorra reflectiva: en infrarrojo la cinta brilla tanto que no se le ve la cara.
# musica: cierre
CARMEN: Aunque anoche la cámara volvió a marcar a alguien en la fila C. Y Mauricio ya no tiene tarjeta.
-> END
