// Capítulo 2 · El corte
// Aprende: prueba de transferencia y ATS (R-E04), autonomía (R-E02), cargas críticas (R-E03),
// PUE (R-E01), N+1 y 2N (S-03) y el reparto entre circuitos A y B (S-20).
// Entradas: handover, transfer_test, transfer_test_ats (con el ATS en AUTO), ups_autonomy,
// ups_autonomy_done (el generador tomó la carga), pdu_balance, pdu_balance_done (al encontrar el
// circuito) y closing. Convenciones: docs/guion.md.

-> handover

=== handover ===
# fondo: noc
# musica: rutina
# voz: presencial
ROSA: Hoy Don Wilson hace la prueba de transferencia: simula un corte para comprobar que el generador entra solo. Tú lo acompañas.
- (pregunta_autonomia)
ROSA: Si se va la luz, el UPS sostiene todo con baterías. ¿Cómo sabes cuánto aguanta?
* [Divido la energía que queda para la carga]
    ROSA: Eso: energía entre carga. Con más carga, menos minutos. Por eso en un corte se bajan las cargas que no son críticas.
* [Por el porcentaje de batería]
    ROSA: El porcentaje dice cuánta energía queda, no cuánto dura. Dura más o menos según lo que tenga conectado. ¿Qué te falta saber?
    -> pregunta_autonomia
- (pregunta_redundancia)
ROSA: Para enfriar la sala bastan tres aires de precisión y tenemos cuatro. ¿Cómo se llama eso?
* [2N]
    ROSA: 2N sería tener el doble de todo: seis aires, dos sistemas completos. Aquí sobra uno solo. ¿Cómo se escribe "lo necesario más uno"?
    -> pregunta_redundancia
* [N+1]
    ROSA: Así es: N son los tres que hacen falta, más uno de reserva por si alguno falla.
-
# entrega: leida
ROSA: Hoy no improvises. Si Don Wilson dice que esperes, esperas.
-> END

=== transfer_test ===
# fondo: sala_electrica
# musica: tension_baja
# mecanica: prueba_transferencia
# voz: radio
WILSON: Operador, aquí Wilson, en la sala eléctrica. Venga, que antes de simular el corte revisamos juntos.
- (pregunta_ats)
WILSON: Si el ATS está en manual cuando se va la luz, ¿qué pasa?
* [Transfiere igual, solo que más lento]
    WILSON: No, joven. En manual el ATS espera a que alguien lo mueva. ¿Y quién lo va a mover en un corte de madrugada?
    -> pregunta_ats
* [No transfiere solo: hay que dejarlo en AUTO]
    WILSON: De ley. Por eso se revisa antes. Un generador que no recibe la carga es un adorno caro.
-
WILSON: Mire el panel del ATS: quedó en manual desde el mantenimiento. Déjelo en AUTO.
-> END

=== transfer_test_ats ===
# fondo: sala_electrica
# musica: tension_baja
# voz: presencial
WILSON: Listo, está en AUTO. A las nueve y diez abro la red y contamos: el generador tiene que tomar la carga solito.
-> END

=== ups_autonomy ===
# fondo: sala_electrica
# musica: tension_alta
# mecanica: autonomia_ups
# voz: radio
WILSON: ¡Chuta! Abrí la red y el generador se demora en tomar la carga. El UPS está en batería.
ROSA: Te escucho por la radio. Calcula cuánto aguanta y decide qué bajas.
- (pregunta_carga)
ROSA: ¿Qué apagas primero para alargar la batería?
* [Las luces de oficina y lo que no es crítico]
    ROSA: Bien. Menos carga, más minutos. Lo crítico se queda prendido.
* [Un rack de la fila C]
    ROSA: Los racks son la razón de ser del centro: son carga crítica y no se tocan. ¿Qué hay aquí que nadie extrañe un rato?
    -> pregunta_carga
- (pregunta_pue)
ROSA: Ya que estamos: si apagas las luces de oficina, ¿el PUE sube o baja?
* [Sube]
    ROSA: Acuérdate de la fórmula: energía total entre energía de TI. ¿Cuál de las dos cambió al apagar las luces?
    -> pregunta_pue
* [Baja]
    ROSA: Eso. Baja la energía total y la de TI se queda igual. Lo ideal sería 1,0: que toda la energía fuera a los equipos.
-
ROSA: El tablero de cargas está en la sala eléctrica. Lo crítico no se toca.
-> END

=== ups_autonomy_done ===
# fondo: sala_electrica
# musica: rutina
# voz: radio
WILSON: ¡Ya tomó! El generador tiene la carga. Prueba aprobada, con susto incluido.
-> END

=== pdu_balance ===
# fondo: noc
# musica: tension_baja
# mecanica: balance_ab
# voz: radio
WILSON: Con el generador sosteniendo todo, revisemos los circuitos A y B de la fila C: cada servidor tiene dos fuentes, una en cada circuito.
- (pregunta_ab)
WILSON: Si el circuito A va lleno y el B también, ¿qué pasa cuando uno de los dos se cae?
* [El que queda no alcanza y se cae también]
    WILSON: Así es. Por eso se reparte la carga con margen.
* [El otro toma toda la carga sin problema]
    WILSON: ¿Con qué capacidad, si ya va lleno? Haga la cuenta: lo que llevaban los dos ahora lo tiene que llevar uno.
    -> pregunta_ab
-
WILSON: En el monitor tiene la medición de cada circuito. Compárela con el inventario: alguno no cuadra.
-> END

=== pdu_balance_done ===
# fondo: noc
# musica: tension_alta
# voz: radio
# pista: c7_circuito_b
WILSON: Esto sí no me cuadra: el circuito B del C7 consume más de lo que suman sus dos servidores del inventario. ¿Qué más hay ahí conectado?
-> END

=== closing ===
# fondo: noc
# musica: cierre
# voz: telefono
ROSA: Te llamo antes de entrar. Leí la bitácora: el generador tardó, pero la batería alcanzó.
ROSA: Lo del circuito B del C7 anótalo con la medición exacta. Un inventario dice lo que alguien escribió; un medidor dice lo que pasa.
-> END
