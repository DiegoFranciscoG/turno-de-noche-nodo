// Capítulo 0 · Primer turno
// Aprende: espacios del centro de datos (S-02, F68), control de acceso y seguridad al trabajar.
// Entradas: handover (08:00), un nudo por misión (registration, tour, zones_map), los nudos que se
// abren al cumplir un paso o una misión (registration_go, registration_done, tour_computer_room,
// tour_electrical_room) y closing (16:00). Convenciones y etiquetas: docs/guion.md.

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: Te doy la bienvenida al Nodo Tomebamba. Soy Rosa Guamán, jefa del turno de noche: yo me voy a dormir y tú te quedas con el día.
ROSA: Hoy no vas a arreglar nada. Hoy vas a aprender dónde está cada cosa y quién puede entrar a dónde.
- (pregunta_entrada)
ROSA: Los cables de los proveedores de internet llegan desde la calle. ¿A qué cuarto crees que entran primero?
* [A la sala eléctrica]
    ROSA: La sala eléctrica es de energía: tableros, UPS y la transferencia al generador. Los datos de afuera llegan a otro lado. Fíjate en los nombres del plano.
    -> pregunta_entrada
* [Al cuarto de entrada]
    ROSA: Eso. Ahí el cableado de afuera se encuentra con el nuestro. De ahí pasa al área de distribución principal y de ahí a las filas.
* [Directo a los racks de servidores]
    ROSA: Si cada proveedor metiera su cable hasta un rack, nadie sabría qué está conectado a qué. Hay un cuarto que hace de puerta. ¿Cuál será?
    -> pregunta_entrada
-
ROSA: Empieza por la garita: Doña Carmen te registra. Sin registro no entras ni a la sala de cómputo ni a la eléctrica.
# entrega: leida
ROSA: Y una cosa: si ves que el edificio se oscurece, no es el foco. Es que algo se quedó sin hacer.
-> END

=== registration ===
# fondo: garita
# musica: rutina
# mecanica: registro_ingreso
# voz: radio
CARMEN: Operador, aquí Carmen Sigüenza, en la garita de la recepción. Venga a registrarse antes de entrar a cualquier sala.
CARMEN: Es al final del pasillo de servicio, saliendo por la puerta derecha del NOC. El libro está en el mostrador.
-> END

=== registration_go ===
# fondo: garita
# musica: rutina
# voz: presencial
CARMEN: Buenos días, operador. Firme el libro de ingreso: nombre, hora y a qué viene.
CARMEN: Su tarjeta es personal. Si se la presta a alguien, para el sistema fue usted el que entró.
- (pregunta_visita)
CARMEN: Una prueba, ya que es su primer día: llega un técnico de un proveedor, muy amable, pero sin orden de trabajo. ¿Qué hace?
* [Le pido la orden de trabajo antes de todo]
    CARMEN: Así mismo. Sin orden no entra, por amable que sea. Y si entra, se registra y se acompaña.
* [Lo dejo pasar si lo acompaño]
    CARMEN: Acompañar está bien, pero primero tiene que existir una orden de trabajo. Si no hay orden, ¿a qué viene?
    -> pregunta_visita
-
CARMEN: Ahora sí, el libro. Está ahí, en el mostrador.
-> END

=== registration_done ===
# fondo: garita
# musica: rutina
# voz: presencial
CARMEN: Listo, ya consta. Ah, y fíjese en esto.
# pista: visitas_de_madrugada
CARMEN: El de climatización vino otra vez de madrugada. Dice que es el filtro. Siempre es el filtro.
CARMEN: Yo lo anoto todo. Uno nunca sabe.
-> END

=== tour ===
# fondo: noc
# musica: calma
# mecanica: recorrido_guiado
# voz: radio
ROSA: Te hablo por radio. Sigue la baliza: la sala de cómputo, la sala eléctrica y de vuelta al NOC. El cuarto de entrada lo verás en el plano.
ROSA: A la sala de cómputo se entra por la puerta de vidrio, frente al escritorio. Tu tarjeta la abre.
-> END

=== tour_computer_room ===
# fondo: sala_computo
# musica: calma
# voz: radio
ROSA: Ya estás adentro. Los racks están frente a frente: por un pasillo llega el aire frío y por el otro sale el caliente.
- (pregunta_pasillo)
ROSA: Estás entre dos filas y sientes frío en la cara. ¿En qué pasillo estás?
* [En el pasillo caliente]
    ROSA: Por el caliente los servidores botan el aire que ya usaron. ¿Te daría frío ahí?
    -> pregunta_pasillo
* [En el pasillo frío]
    ROSA: Correcto. Por ahí respiran los equipos. Acuérdate de eso mañana.
-
ROSA: Ahora sigue a la sala eléctrica, al fondo a la derecha. Don Wilson te espera.
-> END

=== tour_electrical_room ===
# fondo: sala_electrica
# musica: calma
# voz: presencial
WILSON: Buenos días. Wilson Pauta, electricista. Aquí la regla es una sola: nadie abre un tablero si no está calificado. Ni para ver.
WILSON: Si algo huele a quemado, no se acerque: me llama a mí y avisa al NOC. Primero su seguridad, después los equipos.
WILSON: Ahora vuelva al NOC, que la ingeniera Rosa le tiene una última tarea.
-> END

=== zones_map ===
# fondo: noc
# musica: calma
# mecanica: plano_zonas
# voz: radio
ROSA: Último ejercicio del día. En el plano del monitor marca cada zona: cuarto de entrada, distribución principal, filas de equipos, sala eléctrica y NOC.
- (pregunta_principal)
ROSA: Si el switch central se apaga, se cae todo el centro. ¿En qué zona crees que está?
* [En el área de distribución principal]
    ROSA: Eso. La distribución principal es el corazón del cableado: de ahí salen las conexiones a cada fila.
* [En una fila de equipos cualquiera]
    ROSA: Las filas tienen los servidores. Lo que conecta a todas las filas tiene que estar en un punto central. ¿Cuál del plano?
    -> pregunta_principal
-
ROSA: Siéntate, abre el monitor y busca la pestaña Plano. Con eso ya sabes moverte; lo demás se aprende con los sustos.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Primer turno sin incidentes: eso casi nunca pasa.
ROSA: Carmen me contó lo del de climatización en la madrugada. Anótalo en la bitácora: quién, a qué hora y para qué.
ROSA: Mañana toca revisar la fila C. Dicen que el C7 anda caliente.
-> END
