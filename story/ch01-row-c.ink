// Capítulo 1 · Calor en la fila C
// Escena de muestra del plan, ampliada para el prototipo de la fase 1.
// Las etiquetas "# clave: valor" le indican al juego qué fondo, música o mecánica activar.

// El juego escribe aquí el límite calculado con los datos de ASHRAE y la altitud del Nodo.
VAR limite_max = "27"

-> calor_fila_c

=== calor_fila_c ===
# fondo: sala_fila_c_noche
# musica: tension_baja
ROSA: Llegó la alerta de temperatura de la fila C. Antes de tocar nada, mide.
* [Tomar la cámara térmica] -> medir
* [Bajar el aire acondicionado al mínimo]
    ROSA: ¿Y gastar energía enfriando toda la sala por un rack? Primero entiende el problema.
    -> calor_fila_c

= medir
# mecanica: termica_fila_c
ROSA: Recuerda: lo que importa es la temperatura a la ENTRADA del servidor, no la de atrás.
ROSA: Y estamos en Cuenca, a más de 2400 metros: para equipos clase A1 el límite baja a {limite_max} °C.
-> END

=== resuelto ===
# mecanica: ninguna
ROSA: Bien. Todas las entradas en rango y sin enfriar la sala entera.
ROSA: Pero mira el C7. El inventario dice dos servidores y menos de un kilovatio... ¿de dónde sale ese calor?
* [Anotar la pista en la bitácora]
    # pista: c7_calor_sin_inventario
    ROSA: Anótalo. Mañana revisamos sus circuitos.
    -> END
