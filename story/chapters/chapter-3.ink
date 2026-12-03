// Capítulo 3 · Etiquetas cruzadas
// Aprende: identificador y registro de cada cable (S-19), localizador de tonos, certificación de
// cobre y los 90 m del enlace permanente (R-I06, R-C03).
// Entradas: handover, trace_cable, trace_cable_done, patch_map, patch_map_done, certify_link,
// certify_link_done y closing. Convenciones: docs/guion.md.

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: Andrés dice que el puerto 14 del patch panel de la fila C va al C5, según la etiqueta. Pero el C5 no responde por ahí.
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
ANDRES: Te escribo desde el chat. Pon el generador de tono en el puerto 14 y pasa la sonda por la fila hasta que pite. El patch panel está en el pasillo frío.
ANDRES: Yo lo haría, pero mi café se enfrió otra vez. Es el tercer café frío del día.
- (pregunta_sonda)
ANDRES: La sonda va a pitar en racks vecinos. ¿Cómo sabes cuál es el cable?
* [Busco donde pita más fuerte, cable por cable]
    ANDRES: Eso. Vas acercando la sonda a cada cable hasta que el tono no deja dudas.
* [Me quedo con el primero que pite]
    ANDRES: El tono se cuela a los cables de al lado. Que pite no basta. ¿Dónde tendría que pitar más fuerte?
    -> pregunta_sonda
-
-> END

=== trace_cable_done ===
# fondo: sala_computo
# musica: tension_alta
# voz: chat
# pista: etiquetas_cambiadas
ANDRES: ¿Pita en el C7? ¿No en el C5? Entonces alguien cambió las etiquetas. Y no fui yo: yo etiqueto bonito.
-> END

=== patch_map ===
# fondo: noc
# musica: tension_baja
# mecanica: mapa_patch_panel
# voz: radio
ROSA: Corrige el registro del patch panel con lo que encontraste. Lo tienes en el monitor, puerto por puerto.
- (pregunta_registro)
ROSA: Si corriges la etiqueta pero no el registro, ¿qué pasa la próxima vez?
* [Nada: la etiqueta ya está bien]
    ROSA: El que venga después va a mirar el registro desde el NOC, no va a ir a ver la etiqueta. ¿Qué va a encontrar?
    -> pregunta_registro
* [El registro vuelve a mentir]
    ROSA: Exacto. Etiqueta y registro se corrigen juntos, o no se corrige nada.
-
-> END

=== patch_map_done ===
# fondo: noc
# musica: tension_alta
# voz: radio
# pista: puerto_fuera_de_plano
ROSA: Espera. El puerto 22 tiene un cable conectado y en el plano no existe. ¿A dónde va eso?
-> END

=== certify_link ===
# fondo: sala_computo
# musica: tension_baja
# mecanica: certificador
# voz: chat
ANDRES: Ya que andas en eso, certifica el enlace del C5. El certificador mide mapa de cableado, longitud, pérdida y diafonía.
- (pregunta_largo)
ANDRES: Si te sale falla de longitud, ¿qué es lo primero que miras?
* [Si pasa de los 90 m del enlace permanente]
    ANDRES: Bingo. Hasta 90 metros el enlace permanente, y 100 el canal completo con los cordones.
* [La marca del cable]
    ANDRES: Puede ser malo, pero el certificador te está diciendo otra cosa: longitud. ¿Hasta cuánto puede medir un enlace permanente?
    -> pregunta_largo
-
-> END

=== certify_link_done ===
# fondo: sala_computo
# musica: rutina
# voz: chat
ANDRES: Lo dejo reportado para rehacer la ruta. Alguien lo llevó por el camino largo. Mi café y yo te debemos una.
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Dos etiquetas del C7 cambiadas y un puerto que no está en el plano. Eso ya no es descuido.
ROSA: Mañana sigue ese cable desde la red. Andrés te va a enseñar a leer el switch sin tocar nada.
-> END
