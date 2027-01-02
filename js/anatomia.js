/* Estructura anatómica del catálogo: grupo → zona → ejercicio.
   ANAT es la fuente única: de ahí salen los grupos principales y de apoyo de cada ejercicio (e.muscles), lo que se pinta en la
   figura y el volumen semanal. Formato: 'zonas principales > zonas de apoyo'. Se carga tras ejercicios5.js. */
(function () {
  'use strict';
  var TW = window.TW, E = TW.makeEx, G = ['hipertrofia', 'definicion'], GC = ['definicion', 'resistencia', 'calistenia'];

  TW.MUSCLES = { pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', antebrazos: 'Antebrazos', abdomen: 'Abdomen', gluteos: 'Glúteos', cuadriceps: 'Cuádriceps', isquiotibiales: 'Isquiotibiales', aductores: 'Aductores', pantorrillas: 'Pantorrillas', cuerpo_completo: 'Cuerpo completo', cardio: 'Cardio', movilidad: 'Movilidad' };

  /* zona: [nombre, grupo, músculos, qué hace, fuentes] */
  TW.ZONES = {
    pec_sup: ['Pecho superior', 'pecho', 'Pectoral mayor, porción clavicular', 'Lleva el brazo al frente y arriba.', ['vella']],
    pec_est: ['Pecho medio e inferior', 'pecho', 'Pectoral mayor, porción esternocostal', 'Junta el brazo hacia el centro del cuerpo.', ['vella', 'flex']],
    dorsal: ['Dorsales', 'espalda', 'Dorsal ancho y redondo mayor', 'Baja y lleva atrás el brazo.', ['vella', 'youdas']],
    trap_med: ['Espalda media', 'espalda', 'Trapecio medio e inferior, romboides', 'Junta y baja las escápulas.', ['vella', 'youdas2']],
    trap_sup: ['Trapecio superior', 'espalda', 'Trapecio superior y elevador de la escápula', 'Eleva los hombros.', ['exrx']],
    lumbar: ['Lumbares', 'espalda', 'Erectores de la columna y multífidos', 'Extiende la columna y la mantiene firme.', ['vella', 'oliva']],
    delt_ant: ['Hombro anterior', 'hombros', 'Deltoides anterior', 'Eleva el brazo al frente.', ['campos', 'coratella']],
    delt_lat: ['Hombro lateral', 'hombros', 'Deltoides medio y supraespinoso', 'Abre el brazo hacia el lado.', ['campos', 'coratella']],
    delt_post: ['Hombro posterior', 'hombros', 'Deltoides posterior', 'Lleva el brazo atrás y afuera.', ['vella', 'youdas2']],
    manguito: ['Manguito rotador', 'hombros', 'Infraespinoso y redondo menor', 'Gira el brazo hacia fuera y centra el hombro.', ['vella']],
    biceps: ['Bíceps', 'biceps', 'Bíceps braquial y braquial', 'Flexiona el codo y gira la palma arriba.', ['vella', 'youdas']],
    triceps: ['Tríceps', 'triceps', 'Tríceps braquial, tres cabezas', 'Estira el codo.', ['vella', 'maeo23']],
    ante_flex: ['Flexores de la muñeca', 'antebrazos', 'Flexores de muñeca y dedos', 'Cierran la mano y doblan la muñeca: agarre.', ['exrx']],
    ante_ext: ['Extensores y braquiorradial', 'antebrazos', 'Extensores de la muñeca y braquiorradial', 'Levantan el dorso de la mano y ayudan al codo.', ['exrx', 'vella']],
    recto: ['Recto abdominal', 'abdomen', 'Recto abdominal', 'Enrolla el tronco y frena el arqueo lumbar.', ['vella', 'oliva']],
    oblicuos: ['Oblicuos', 'abdomen', 'Oblicuo externo e interno', 'Giran e inclinan el tronco, o lo impiden.', ['vella', 'oliva']],
    transverso: ['Abdomen profundo', 'abdomen', 'Transverso del abdomen', 'Sujeta el abdomen como una faja.', ['vella', 'oliva']],
    glut_max: ['Glúteo mayor', 'gluteos', 'Glúteo mayor', 'Extiende la cadera.', ['neto', 'distefano']],
    glut_med: ['Glúteo medio', 'gluteos', 'Glúteo medio y menor', 'Abre la pierna y nivela la pelvis.', ['distefano', 'boren']],
    cuad: ['Cuádriceps', 'cuadriceps', 'Recto femoral y vastos', 'Estira la rodilla.', ['vella', 'kubo']],
    psoas: ['Flexores de cadera', 'cuadriceps', 'Psoas ilíaco y recto femoral', 'Elevan el muslo.', ['vella']],
    isquios: ['Isquiotibiales', 'isquiotibiales', 'Bíceps femoral, semitendinoso y semimembranoso', 'Doblan la rodilla y extienden la cadera.', ['vella', 'maeo21']],
    aductores: ['Aductores', 'aductores', 'Aductor mayor, largo y corto, grácil', 'Cierran las piernas y ayudan en sentadillas profundas.', ['serner', 'kubo']],
    gemelos: ['Gemelos', 'pantorrillas', 'Gastrocnemio', 'Eleva el talón con la rodilla recta.', ['kinoshita']],
    soleo: ['Sóleo', 'pantorrillas', 'Sóleo', 'Eleva el talón; domina con la rodilla doblada.', ['kinoshita']],
    tibial: ['Tibial anterior', 'pantorrillas', 'Tibial anterior', 'Levanta la punta del pie.', ['exrx']]
  };
  TW.REFS = {
    vella: ['Vella, New Anatomy for Strength & Fitness Training (2018)', null],
    exrx: ['ExRx: directorio de ejercicios por músculo', 'https://exrx.net/Lists/Directory'],
    flex: ['Revisión: activación en variaciones de flexiones', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9121296'],
    youdas: ['Youdas 2010: dominadas pronas y supinas (EMG)', 'https://pubmed.ncbi.nlm.nih.gov/21068680/'],
    youdas2: ['Youdas 2016: remo invertido (EMG)', 'https://pubmed.ncbi.nlm.nih.gov/26422610/'],
    marchetti: ['Marchetti y Uchida 2011: pullover, pectoral y dorsal (EMG)', 'https://www.scielo.br/j/rbme/a/hgLVvr5bbPXfTmnJFrjmDFy/'],
    campos: ['Campos 2020: porciones del deltoides (EMG)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7706677'],
    coratella: ['Coratella 2020: elevaciones laterales y frontales (EMG)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819'],
    oliva: ['Oliva-Lozano 2020: músculos del core (revisión)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7345922'],
    neto: ['Neto 2020: glúteo mayor (revisión)', 'https://pubmed.ncbi.nlm.nih.gov/32132843/'],
    distefano: ['Distefano 2009: glúteo medio y mayor (EMG)', 'https://pubmed.ncbi.nlm.nih.gov/19574661/'],
    boren: ['Boren 2011: glúteos en ejercicios de rehabilitación', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3201064'],
    kubo: ['Kubo 2019: sentadilla profunda y volumen muscular (RM)', 'https://pubmed.ncbi.nlm.nih.gov/31230110/'],
    serner: ['Serner 2014: aductores en ocho ejercicios (EMG)', 'https://pubmed.ncbi.nlm.nih.gov/23511698/'],
    kinoshita: ['Kinoshita 2023: pantorrilla de pie y sentado (RM)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10753835'],
    maeo21: ['Maeo 2021: curl femoral sentado y tumbado (RM)', 'https://pubmed.ncbi.nlm.nih.gov/33009197/'],
    maeo23: ['Maeo 2023: tríceps con brazos arriba', 'https://doi.org/10.1080/17461391.2022.2100279']
  };

  /* ---------- ejercicios que faltaban para cubrir cada zona ---------- */
  TW.EX_SRC = { pullover_mancuerna: ['marchetti'] };
  function X(id, en, es, how, pat, eq, diff, range, rest, o, lv) {
    TW.CATALOG.push(E(Object.assign({ id: id, name: es, pattern: pat, muscles: [], equip: eq, diff: diff, goals: G, note: how, range: range, rest: rest, src: 'casa' }, o || {}, lv ? { prog: 'carga', lv: lv } : {}))); TW.EX_EN[id] = [en, how];
  }
  X('abduccion_tumbado', 'Side-lying hip abduction', 'Abducción de cadera tumbado', 'De lado, cuerpo en línea. Sube la pierna de arriba recta, con la punta al frente y el talón un poco atrás; baja lento. Haz ambos lados.', 'aislamiento', [], 1, [12, 20], 45, { goals: GC.concat(G) });
  X('caminata_lateral_banda', 'Lateral band walk', 'Caminata lateral con banda', 'Banda sobre las rodillas, media sentadilla. Da pasos cortos de lado sin que las rodillas se metan ni el tronco se balancee.', 'aislamiento', ['banda_turquesa'], 1, [10, 15], 45, { goals: GC.concat(G) });
  X('aduccion_tumbado', 'Side-lying hip adduction', 'Aducción de cadera tumbado', 'De lado, cruza la pierna de arriba por delante y apoya el pie. Eleva la de abajo, recta, y baja sin dejarla caer. Haz ambos lados.', 'aislamiento', [], 1, [12, 20], 45, { goals: GC.concat(G) });
  X('plancha_copenhague', 'Copenhagen plank', 'Plancha Copenhague', 'Plancha lateral con la pierna de arriba sobre el banco. Empieza con la rodilla apoyada; aprieta hacia el banco y mantén la cadera alta. Avanzado: progresa despacio.', 'aislamiento', ['banco'], 3, [10, 25], 60, { prog: 'tiempo', unit: 'seg', goals: GC.concat(G) });
  X('gym_aductor', 'Hip adduction machine', 'Aductor en máquina', 'Espalda apoyada; cierra las piernas sin golpe, pausa 1 s y abre lento hasta un estiramiento cómodo.', 'aislamiento', ['gimnasio'], 1, [12, 15], 60, null, [20, 35, 50]);
  X('zancada_lateral', 'Lateral lunge', 'Zancada lateral', 'Da un paso ancho al lado, lleva la cadera atrás y dobla esa rodilla; la otra pierna queda recta. Empuja para volver.', 'zancada', [], 2, [8, 12], 60, { goals: GC.concat(G) });
  X('curl_muneca', 'Wrist curl', 'Curl de muñeca', 'Antebrazos sobre los muslos, palmas arriba. Deja bajar la mancuerna y dobla la muñeca hacia arriba, sin mover el antebrazo.', 'aislamiento', ['mancuernas'], 1, [12, 20], 45, null, [4, 6, 10]);
  X('curl_inverso', 'Reverse curl', 'Curl inverso', 'Como un curl, con las palmas hacia abajo y la muñeca recta. Usa menos peso que en el curl normal.', 'aislamiento', ['mancuernas'], 1, [10, 15], 60, null, [4, 6, 10]);
  X('rotacion_externa_banda', 'Band external rotation', 'Rotación externa con banda', 'Codos pegados al cuerpo a 90°. Separa las manos girando los brazos hacia fuera y vuelve lento. Banda ligera: es control, no fuerza máxima.', 'aislamiento', ['banda_turquesa'], 1, [12, 20], 45, { goals: GC.concat(G) });
  X('elevacion_y', 'Prone Y raise', 'Elevación en Y boca abajo', 'Boca abajo, brazos en Y con pulgares arriba. Eleva los brazos llevando las escápulas abajo y atrás; el cuello queda largo.', 'aislamiento', [], 1, [10, 15], 45, { goals: GC.concat(G) });
  X('buenos_dias', 'Good morning', 'Buenos días con barra', 'Barra sobre el trapecio, rodillas algo flexionadas. Lleva la cadera atrás con la espalda plana y sube apretando glúteos. Empieza solo con la barra.', 'bisagra', ['barra', 'discos'], 3, [8, 12], 120, null, [10, 20, 35]);
  X('extension_lumbar', 'Back extension', 'Extensión en banco romano', 'Apoya la cadera en el borde y baja con la espalda recta; sube hasta quedar en línea, sin pasarte de arco.', 'bisagra', ['gimnasio'], 1, [10, 15], 75);
  X('nordico', 'Nordic hamstring curl', 'Curl nórdico', 'Rodillas acolchadas y talones sujetos. Cuerpo recto de rodillas a cabeza; baja lo más lento que puedas y ayúdate con las manos para volver.', 'aislamiento', [], 3, [3, 8], 75, { goals: GC.concat(G) });
  X('gym_curl_sentado', 'Seated leg curl', 'Curl femoral sentado', 'Muslos sujetos y espalda apoyada. Dobla las rodillas llevando los talones atrás y vuelve lento hasta casi estirar.', 'aislamiento', ['gimnasio'], 1, [10, 15], 60, null, [15, 25, 40]);
  X('pantorrilla_sentado', 'Seated calf raise', 'Pantorrilla sentado', 'Sentado, mancuernas sobre las rodillas y puntas apoyadas. Eleva los talones, pausa 1 s y baja lento.', 'aislamiento', ['mancuernas'], 1, [15, 20], 45, null, [8, 12, 20]);
  X('elevacion_puntas', 'Tibialis raise', 'Elevación de puntas', 'Espalda en la pared y pies un paso adelante. Levanta las puntas lo más alto posible y baja lento.', 'aislamiento', [], 1, [15, 25], 45, { goals: GC.concat(G) });
  X('press_pallof', 'Pallof press', 'Press Pallof con banda', 'Banda anclada a un lado, a la altura del pecho. Estira los brazos al frente y no dejes que el tronco gire. Haz ambos lados.', 'core', ['banda_rosa'], 1, [10, 15], 45, { goals: GC.concat(G) });

  /* ---------- clasificación de cada ejercicio de fuerza ---------- */
  var A = TW.ANAT = {}, set = function (v, ids) { ids.split(' ').forEach(function (id) { A[id] = v; }); };
  /* pecho */
  set('pec_est,pec_sup > triceps,delt_ant', 'flexiones flexiones_rodillas flexiones_tempo flexiones_banda press_banca press_mancuernas press_suelo press_suelo_mochila gym_press_pecho press_pecho_banda');
  set('pec_sup > pec_est,delt_ant,triceps', 'flexiones_pies_elevados press_inclinado');
  set('pec_est,pec_sup > delt_ant', 'gym_aperturas aperturas_suelo aperturas_banda aperturas_polea');
  set('pec_est > triceps,delt_ant', 'fondos_paralelas');
  set('pec_est > dorsal,triceps', 'pullover_mancuerna');
  /* espalda */
  set('dorsal > biceps,trap_med,delt_post', 'dominadas dominadas_banda dominadas_supinas dominadas_supinas_banda gym_jalon jalon_banda');
  set('dorsal,trap_med > biceps,delt_post', 'remo_invertido remo_banda remo_banda_turquesa remo_banda_sentado gym_remo_polea remo_mancuerna remo_kb');
  set('dorsal,trap_med > biceps,delt_post,lumbar', 'remo_barra remo_mancuernas_2 remo_mochila');
  set('dorsal > pec_est,delt_post', 'pullover_polea'); set('trap_sup > ante_flex', 'encogimientos'); set('lumbar > glut_max,isquios', 'superman'); set('lumbar > glut_max,recto,delt_post', 'bird_dog'); set('trap_med > delt_post', 'elevacion_y');
  /* hombros */
  set('delt_ant,delt_lat > triceps', 'press_hombro press_arnold gym_press_hombro'); set('delt_ant,delt_lat > triceps,oblicuos', 'kb_press'); set('delt_ant > pec_sup,triceps', 'pike_push_up'); set('delt_lat > trap_sup', 'elevaciones_laterales elevacion_lateral_banda'); set('delt_ant > pec_sup', 'elevacion_frontal');
  set('delt_post > trap_med', 'pajaros_mancuernas pull_apart_banda'); set('delt_post > trap_med,manguito', 'face_pull_banda'); set('manguito > delt_post', 'rotacion_externa_banda');
  /* brazos */
  set('biceps > ante_ext', 'curl_biceps curl_barra curl_banda curl_mochila curl_excentrico gym_curl_polea'); set('biceps', 'curl_concentrado curl_concentrado_mochila curl_inclinado curl_predicador'); set('biceps,ante_ext', 'curl_martillo curl_martillo_banda');
  set('triceps', 'extension_triceps extension_triceps_banda extension_mochila extension_tumbado press_frances_barra press_frances_mochila patada_triceps gym_triceps_polea pushdown_banda'); set('triceps > pec_est,delt_ant', 'fondos_banco fondos_silla flexiones_diamante press_cerrado');
  set('ante_flex', 'curl_muneca'); set('ante_ext > biceps', 'curl_inverso');
  /* abdomen */
  set('recto > oblicuos', 'crunch crunch_inverso gym_crunch_polea'); set('recto,transverso > oblicuos', 'plancha'); set('oblicuos > glut_med,recto', 'plancha_lateral'); set('oblicuos,recto', 'bicycle_crunch'); set('recto,transverso > psoas', 'dead_bug'); set('recto > psoas,oblicuos', 'elevacion_piernas elevacion_piernas_suelo');
  set('recto,transverso > oblicuos,delt_ant', 'plancha_toques'); set('recto > psoas,delt_ant', 'mountain_climbers'); set('oblicuos,transverso > recto', 'press_pallof');
  /* glúteos */
  set('glut_max > isquios', 'puente_gluteo puente_banda_rosa puente_mancuerna_suelo gym_puente_maquina hip_thrust_mancuerna hip_thrust_barra patada_gluteo'); set('glut_max,glut_med > isquios', 'puente_una_pierna'); set('glut_med', 'abduccion_banda_turquesa abduccion_tumbado caminata_lateral_banda gym_abductor');
  set('glut_max,cuad > glut_med', 'step_up step_up_mancuernas'); set('glut_max > isquios,lumbar', 'kb_swing'); set('glut_max > isquios,cuad,lumbar,aductores', 'peso_muerto_kb peso_muerto_barra');
  /* cuádriceps */
  set('cuad > glut_max,aductores', 'sentadilla sentadilla_goblet kb_goblet goblet_pausa sentadilla_barra sentadilla_frontal sentadilla_tempo gym_prensa'); set('cuad > glut_max,glut_med', 'sentadilla_banda sentadilla_bulgara zancadas zancada_atras zancada_atras_mancuernas zancada_caminando'); set('cuad,aductores > glut_max', 'sentadilla_sumo zancada_lateral'); set('cuad', 'sentadilla_pared gym_extension_cuad');
  /* isquiotibiales, aductores, pantorrillas */
  set('isquios > glut_max,lumbar', 'peso_muerto_rumano rdl_barra rdl_tempo rdl_mochila rdl_kb buenos_dias'); set('isquios > glut_max,glut_med', 'peso_muerto_1pierna'); set('isquios > glut_max', 'puente_talones curl_femoral_toalla nordico'); set('isquios', 'gym_curl_femoral gym_curl_sentado'); set('lumbar > glut_max,isquios', 'extension_lumbar');
  set('aductores', 'aduccion_tumbado gym_aductor'); set('aductores > oblicuos', 'plancha_copenhague');
  set('gemelos > soleo', 'elevacion_pantorrillas pantorrillas_mancuernas pantorrilla_1pierna pantorrillas_mochila pantorrillas_pausa'); set('soleo > gemelos', 'pantorrilla_sentado'); set('tibial', 'elevacion_puntas');
  /* cuerpo completo: el grupo es el conjunto; las zonas dicen qué carga más */
  set('cuad,glut_max,delt_ant > triceps,recto', 'thruster_mancuernas thruster_mochila sentadilla_alcance'); set('ante_flex,trap_sup > oblicuos,glut_med', 'paseo_granjero'); set('cuad,pec_est > glut_max,delt_ant,triceps,recto', 'burpees');
  var FULL = { thruster_mancuernas: 1, thruster_mochila: 1, sentadilla_alcance: 1, paseo_granjero: 1, burpees: 1 };

  function cut(s) { return s ? s.split(',').map(function (x) { return x.trim(); }) : []; }
  TW.zonesOf = function (e) { var v = e && A[e.id]; if (!v) return null; var p = v.split('>'); return { main: cut(p[0].trim()), sec: cut((p[1] || '').trim()) }; };
  function groups(z) { var m = [], add = function (k) { var g = TW.ZONES[k][1]; if (m.indexOf(g) < 0) m.push(g); }; z.main.forEach(add); var n = m.length; z.sec.forEach(add); return { all: m, n: n }; }
  TW.CATALOG.forEach(function (e) {
    var z = TW.zonesOf(e); if (!z) return; var g = groups(z);
    e.nm = FULL[e.id] ? 1 : g.n;   /* cuántos grupos son principales */
    e.muscles = FULL[e.id] ? ['cuerpo_completo'].concat(e.id === 'burpees' ? ['cardio'] : [], g.all) : g.all;
  });
  /* estiramientos */
  var fx = { flex_aductores: ['aductores'], flex_cuello: ['espalda'] }; TW.CATALOG.forEach(function (e) { if (fx[e.id]) e.muscles = fx[e.id].concat('movilidad'); });
  /* glúteo medio y pliométricos: los avisos de rutina siguen leyendo e.muscles */
  TW.groupOf = function (z) { return TW.ZONES[z] ? TW.ZONES[z][1] : z; };
  TW.zoneName = function (z) { return TW.ZONES[z] ? TW.ZONES[z][0] : TW.MUSCLES[z]; };
  TW.groupZones = function (g) { return Object.keys(TW.ZONES).filter(function (z) { return TW.ZONES[z][1] === g; }); };
  TW.refsFor = function (e) {
    var z = TW.zonesOf(e), k = (TW.EX_SRC[e.id] || []).slice(); if (z) z.main.forEach(function (x) { TW.ZONES[x][4].forEach(function (r) { if (k.indexOf(r) < 0) k.push(r); }); });
    return k.map(function (r) { return TW.REFS[r]; });
  };
})();
