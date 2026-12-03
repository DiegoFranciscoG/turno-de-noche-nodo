// Capítulo 4 · La VLAN fantasma
// Aprende: spine-leaf, VLAN de gestión (1 a 4094), direcciones de una /24, tabla MAC contra
// inventario y por qué una MAC administrada localmente no dice de quién es (R-N01, R-N02, R-C04).
// Entradas: handover, read_terminal, subnet_calc, mac_table, mac_table_done y closing.
// Convenciones: docs/guion.md.

-> handover

=== handover ===
# fondo: noc
# musica: tension_baja
# voz: presencial
ROSA: Hoy es día de red. La de gestión es la que usamos para administrar los equipos: si alguien se mete ahí, se mete a todo.
- (pregunta_spine)
ROSA: Nuestra red es spine-leaf. Los servidores se conectan a los leaf. ¿Y los leaf a qué se conectan?
* [A un solo switch central]
    ROSA: Eso sería un árbol: si ese switch se cae, se cae todo. En spine-leaf hay varios switches en el centro. ¿A cuántos sube cada leaf?
    -> pregunta_spine
* [A todos los spine]
    ROSA: Eso. Cada leaf sube a todos los spine, así el tráfico se reparte por varios caminos y ninguno es el único.
-
# entrega: leida
ROSA: Andrés vio algo raro en la VLAN 10, la de gestión. Él te explica. Tú solo lees: hoy no se configura nada.
-> END

=== read_terminal ===
# fondo: noc
# musica: tension_baja
# mecanica: terminal_red
# voz: chat
ANDRES: Abre la terminal en las tareas del monitor. Es de solo lectura: puedes mirar, no tocar. Como un museo, pero con más cables.
- (pregunta_vlan)
ANDRES: Antes, una de cultura general: ¿hasta qué número puede llegar una VLAN?
* [Hasta 4094]
    ANDRES: Bien. Doce bits dan 4096 valores; el 0 y el 4095 están reservados.
* [Hasta 255]
    ANDRES: Eso sería si el campo fuera de 8 bits. El de la VLAN tiene 12. Haz la cuenta y quítale los reservados.
    -> pregunta_vlan
-
-> END

=== subnet_calc ===
# fondo: noc
# musica: tension_baja
# mecanica: calculo_subred
# voz: chat
ANDRES: La red de gestión tiene máscara de 24 bits. Antes de culpar a un equipo, hay que saber cuántas direcciones tiene de verdad.
- (pregunta_subred)
ANDRES: ¿Qué dos direcciones de una red no se le dan a ningún equipo?
* [La primera y la segunda]
    ANDRES: La segunda se puede usar tranquilo. Una nombra a la red y la otra sirve para hablarle a todos a la vez. ¿Cuáles son?
    -> pregunta_subred
* [La de la red y la de difusión]
    ANDRES: Exacto. Con eso ya puedes hacer la cuenta de la red.
-
-> END

=== mac_table ===
# fondo: noc
# musica: tension_alta
# mecanica: tabla_mac
# voz: chat
ANDRES: Ahora la tabla de direcciones MAC de la VLAN 10. Compárala con el inventario: sobra una.
-> END

=== mac_table_done ===
# fondo: noc
# musica: tension_alta
# voz: chat
ANDRES: Ahí está, en el puerto 22: el mismo que no estaba en el plano.
- (pregunta_mac)
ANDRES: ¿Cómo sabes que ese equipo no es nuestro?
* [Porque su MAC no está en el inventario]
    ANDRES: Eso. Cada equipo nuestro tiene su MAC, su rack y su responsable en el inventario. Este no tiene nada.
* [Porque su MAC empieza con 02]
    ANDRES: Ese 02 dice que la dirección se asignó a mano, no en fábrica. Las de nuestras máquinas virtuales también. ¿Dónde está anotado cada equipo nuestro?
    -> pregunta_mac
-
# pista: mac_sin_registro
ANDRES: Un equipo sin registro, metido en la red de gestión por un puerto fantasma. Mi café se acaba de congelar.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Un equipo sin registro en la red de gestión, en el puerto que nadie documentó. Esto lo puso alguien con acceso.
ROSA: Mañana no vamos a buscar culpables. Vamos a ordenar los hechos: quién entró, a qué hora y qué cambió.
-> END
