// Capítulo 1 · Calor en la fila C
// Aprende: pasillo frío y caliente, medir en la entrada (R-T01), límite por altitud (R-T05, R-T07)
// y paneles ciegos y baldosas (R-C01).
// Entradas: handover, thermal_scan, tiles_panels, tiles_panels_done (al dejar la fila en rango)
// y closing. Convenciones: docs/guion.md.

// El juego escribe aquí los valores de la partida (dependen de la semilla): el límite de entrada,
// la temperatura del panel atornillado del C7 y un rack con huecos sin panel ciego.
VAR limite_max = "26,5"
VAR temp_c7 = "31"
VAR rack_hueco = "C5"

-> handover

=== handover ===
# fondo: noc
# musica: tension_baja
# voz: presencial
ROSA: Buenos días. Te dejo un regalo: alerta de temperatura en la fila C desde las cinco de la mañana.
- (pregunta_primero)
ROSA: Antes de tocar nada, ¿qué haces?
* [Mido con la cámara térmica]
    ROSA: Eso. Primero se mide; después se decide.
* [Bajo el aire acondicionado al mínimo]
    ROSA: ¿Y gastar energía enfriando toda la sala por un rack? Así no sabes qué pasa. Primero hay que entender el problema.
    -> pregunta_primero
- (pregunta_donde)
ROSA: ¿Y dónde mides la temperatura que importa?
* [Atrás del rack, donde sale el aire]
    ROSA: Atrás siempre va a marcar más: es el aire que el servidor ya calentó. ¿Qué aire le importa al equipo?
    -> pregunta_donde
* [En la entrada de los servidores]
    ROSA: Así es. Al servidor le importa el aire que respira, no el que bota.
-
# entrega: leida
ROSA: Una cosa más: aquí arriba, a 2550 metros, el límite para estos equipos baja a {limite_max} °C. Piensa por qué mientras caminas.
-> END

=== thermal_scan ===
# fondo: pasillo_frio
# musica: tension_baja
# mecanica: termica_fila_c
# voz: radio
ROSA: Estoy en la radio. Pasa la cámara por las entradas de la fila C, de abajo hacia arriba.
- (pregunta_altura)
ROSA: A nivel del mar el límite recomendado es 27 °C. ¿Por qué aquí es {limite_max}?
* [Porque el aire es menos denso y enfría menos]
    ROSA: Exacto. Con menos aire en cada bocanada, el ventilador se lleva menos calor. Por eso la norma baja el límite con la altitud.
* [Porque en Cuenca hace más frío]
    ROSA: El clima de afuera no cambia lo que aguanta el servidor. Piensa en el aire que lo enfría: ¿es igual aquí arriba?
    -> pregunta_altura
-
ROSA: Marca cada servidor que pase de {limite_max} °C. Ahí empieza el trabajo.
-> END

=== tiles_panels ===
# fondo: pasillo_frio
# musica: tension_alta
# mecanica: baldosas_paneles
# voz: radio
ROSA: Mira el {rack_hueco}: tiene espacios vacíos sin panel ciego. Y revisa dónde quedaron las baldosas perforadas: por ahí sale el aire frío.
- (pregunta_hueco)
ROSA: ¿Qué hace el aire frío cuando encuentra un hueco abierto en el rack?
* [Nada: sigue derecho a los servidores]
    ROSA: El aire es perezoso: se va por donde le cuesta menos. ¿Pasa por los servidores o se escapa?
    -> pregunta_hueco
* [Se escapa sin pasar por los equipos]
    ROSA: Eso. Y el aire caliente de atrás puede regresar por el mismo hueco. Tapa los huecos y lleva las baldosas a los racks que las necesitan.
-
ROSA: Después mide otra vez. Lo que no se mide, no se arregló.
-> END

=== tiles_panels_done ===
# fondo: pasillo_frio
# musica: tension_alta
# voz: chat
ANDRES: Te escribo por el chat. La fila ya está en rango, felicitaciones. Pero mira el C7: la cámara marca {temp_c7} °C en un panel ciego, donde según el inventario no hay nada.
# pista: c7_calienta_vacio
ANDRES: El inventario dice que el C7 tiene dos servidores chiquitos y medio rack vacío. Algo detrás de ese panel calienta como un rack lleno. Raro, ¿no?
# voz: presencial
MAURICIO: Buenas, buenas. Mauricio, de climatización. Solo vine a ver el filtro de la manejadora... ya me voy, ya me voy.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Bien hecho con la fila C: mediste antes de tocar.
ROSA: El C7 no me cuadra. Anota en la bitácora: rack casi vacío que calienta como lleno. Y que Mauricio pasó otra vez.
-> END
