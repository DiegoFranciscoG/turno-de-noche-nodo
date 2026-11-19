// Capítulo 3 · Etiquetas cruzadas
// Aprende: identificador y registro de cada cable (S-19), localizador de tonos, certificación de
// cobre y los 90 m del enlace permanente (R-I06, R-C03).
// Entradas: handover, trace_cable, patch_map, certify_link y closing. Convenciones: docs/guion.md.

// El juego escribe aquí los valores de la partida (dependen de la semilla).
VAR puerto = "14"
VAR rack_esperado = "C5"
VAR rack_real = "C7"
VAR largo_enlace = "97"
VAR puerto_oculto = "22"

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: Andrés dice que el puerto {puerto} del patch panel de la fila C va al {rack_esperado}, según la etiqueta. Pero el {rack_esperado} no responde por ahí.
- (pregunta_etiqueta)
ROSA: La etiqueta dice una cosa y la red hace otra. ¿A cuál le crees?
* [A la etiqueta: para eso está]
    ROSA: Una etiqueta la puso una persona, y las personas se equivocan. O mienten. ¿Cómo lo comprobarías tú?
    -> pregunta_etiqueta
* [A ninguna: sigo el cable para comprobarlo]
    ROSA: Eso. Con el localizador de tonos sigues el cable de punta a punta. Lo que encuentres manda.
-
# entrega: leida
ROSA: Cada cable tiene que tener un identificador único y su registro. Si no coinciden, alguien cambió algo sin documentar.
-> END

=== trace_cable ===
# fondo: sala_computo
# musica: tension_baja
# mecanica: localizador_cables
# voz: chat
ANDRES: Te escribo desde el chat. Pon el generador de tono en el puerto {puerto} y pasa la sonda por la fila hasta que pite.
ANDRES: Yo lo haría, pero mi café se enfrió otra vez. Es el tercer café frío del día.
- (pregunta_sonda)
ANDRES: La sonda pita fuerte en dos racks vecinos. ¿Cómo sabes cuál es el cable?
* [Busco donde pita más fuerte, cable por cable]
    ANDRES: Eso. Vas acercando la sonda a cada cable hasta que el tono no deja dudas.
* [Me quedo con el primero que pitó]
    ANDRES: El tono se cuela a los cables de al lado. Que pite no basta. ¿Dónde tendría que pitar más fuerte?
    -> pregunta_sonda
-
# pista: etiquetas_cambiadas
ANDRES: ¿Pita en el {rack_real}? ¿No en el {rack_esperado}? Entonces alguien cambió las etiquetas. Y no fui yo: yo etiqueto bonito.
-> END

=== patch_map ===
# fondo: sala_computo
# musica: tension_baja
# mecanica: mapa_patch_panel
# voz: radio
ROSA: Corrige el mapa del patch panel con lo que encontraste. Puerto por puerto.
- (pregunta_registro)
ROSA: Si corriges la etiqueta pero no el registro, ¿qué pasa la próxima vez?
* [Nada: la etiqueta ya está bien]
    ROSA: El que venga después va a mirar el registro desde el NOC, no va a ir a ver la etiqueta. ¿Qué va a encontrar?
    -> pregunta_registro
* [El registro vuelve a mentir]
    ROSA: Exacto. Etiqueta y registro se corrigen juntos, o no se corrige nada.
-
# pista: puerto_fuera_de_plano
ROSA: Espera. El puerto {puerto_oculto} tiene un cable conectado y en el plano no existe. ¿A dónde va eso?
-> END

=== certify_link ===
# fondo: sala_computo
# musica: tension_baja
# mecanica: certificador
# voz: chat
ANDRES: Ya que estás ahí, certifica el enlace del {rack_esperado}. El certificador mide mapa de cableado, longitud, pérdida y diafonía.
- (pregunta_largo)
ANDRES: Te sale "falla de longitud": el enlace permanente mide {largo_enlace} metros. ¿Por qué falla?
* [Porque pasa de los 90 m del enlace permanente]
    ANDRES: Bingo. Hasta 90 metros el enlace permanente, y 100 el canal completo con los cordones. Alguien lo llevó por el camino largo.
* [Porque el cable es de mala marca]
    ANDRES: Puede ser malo, pero el certificador te está diciendo otra cosa: longitud. ¿Hasta cuánto puede medir un enlace permanente?
    -> pregunta_largo
-
ANDRES: Lo dejo reportado para rehacer la ruta. Gracias. Mi café y yo te debemos una.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Dos etiquetas del C7 cambiadas y un puerto que no está en el plano. Eso ya no es descuido.
ROSA: Mañana sigue ese cable desde la red. Andrés te va a enseñar a leer el switch sin tocar nada.
-> END
