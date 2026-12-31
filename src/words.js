(function (root) {
  'use strict';
  root.Words = {
    es: {
      title: 'Derrumbe', way: 'Dibuja el terreno con el ratón', wayTouch: 'Dibuja el terreno con el dedo',
      F: 'Factor de seguridad', none: 'No hay pendiente que pueda deslizar', states: { fall: 'Se cae', edge: 'Muy justa', thin: 'Aguanta, con poco margen', safe: 'Segura' },
      push: 'Empuja', hold: 'Sujeta', moments: 'kN·m por metro',
      fell: (F) => `Se cayó con F = ${F}`, fellHow: (m3, t) => `${m3} m³ de tierra por cada metro de ancho, unas ${t} toneladas.`, back: 'Volver a antes', go: 'Seguir con este terreno',
      try: 'Prueba con', examples: { cut: 'Desmonte de carretera', weak: 'Ladera con capa blanda', bank: 'Terraplén sobre arcilla blanda', sand: 'Montón de arena' },
      own: 'Talud a medida', height: 'Altura (m)', angle: 'Ángulo (°)', draw: 'Dibujar',
      change: 'Cambia algo', rain: 'Lluvia', rains: ['nada', 'floja', 'moderada', 'fuerte', 'diluvio'], building: 'Edificio', floors: (n) => (n === 0 ? 'sin edificio' : n === 1 ? '1 planta' : `${n} plantas`), drain: 'Poner un dren',
      ground: 'El terreno', layer: (i, n) => (n === 1 ? 'Todo' : i === 0 ? 'Capa de arriba' : i === n - 1 ? 'Capa de abajo' : 'Capa del medio'), addLayer: 'Añadir una capa debajo', removeLayer: 'Quitar esta capa', c: 'Cohesión c (kPa)', phi: 'Rozamiento φ (°)', gamma: 'Peso γ (kN/m³)',
      soils: { sand: 'Arena', gravel: 'Grava', silt: 'Limo', clay: 'Arcilla firme', soft: 'Arcilla blanda', rock: 'Roca alterada' },
      show: 'Ver las rebanadas del cálculo', auto: 'Que se caiga cuando F baje de 1', undo: 'Deshacer', share: 'Copiar enlace', copied: 'Enlace copiado.', notCopied: 'Copia la dirección de la página: ya lleva tu talud.', lang: 'English',
      hint: 'Mueve los puntos blancos, el nivel del agua (azul), las capas y el edificio. Un doble clic en un punto lo quita.', toy: 'Para probar y aprender. No es para calcular proyectos.', warn: 'Esto es para probar y aprender. No lo uses para calcular proyectos ni para saber si un talud de verdad es seguro: eso le toca a un técnico, con ensayos del terreno.', method: 'Método de Bishop simplificado, buscando el círculo más débil. La caída es una simulación para verla, no una predicción.',
      canvas: (F) => `Corte del terreno. Factor de seguridad ${F}.`,
    },
    en: {
      title: 'Derrumbe', way: 'Draw the ground with the mouse', wayTouch: 'Draw the ground with your finger',
      F: 'Factor of safety', none: 'There is no slope that could slide', states: { fall: 'It falls', edge: 'On the edge', thin: 'Holds, with little margin', safe: 'Safe' },
      push: 'Pushes', hold: 'Holds', moments: 'kN·m per metre',
      fell: (F) => `It fell with F = ${F}`, fellHow: (m3, t) => `${m3} m³ of earth for each metre of width, about ${t} tonnes.`, back: 'Go back', go: 'Carry on with this ground',
      try: 'Try', examples: { cut: 'Road cutting', weak: 'Hillside with a soft layer', bank: 'Embankment on soft clay', sand: 'Heap of sand' },
      own: 'Made to measure', height: 'Height (m)', angle: 'Angle (°)', draw: 'Draw it',
      change: 'Change something', rain: 'Rain', rains: ['none', 'light', 'moderate', 'heavy', 'downpour'], building: 'Building', floors: (n) => (n === 0 ? 'no building' : n === 1 ? '1 floor' : `${n} floors`), drain: 'Put in a drain',
      ground: 'The ground', layer: (i, n) => (n === 1 ? 'All of it' : i === 0 ? 'Top layer' : i === n - 1 ? 'Bottom layer' : 'Middle layer'), addLayer: 'Add a layer below', removeLayer: 'Remove this layer', c: 'Cohesion c (kPa)', phi: 'Friction φ (°)', gamma: 'Weight γ (kN/m³)',
      soils: { sand: 'Sand', gravel: 'Gravel', silt: 'Silt', clay: 'Firm clay', soft: 'Soft clay', rock: 'Weathered rock' },
      show: 'Show the slices of the analysis', auto: 'Let it fall when F drops below 1', undo: 'Undo', share: 'Copy link', copied: 'Link copied.', notCopied: 'Copy the address of the page: your slope is in it.', lang: 'Español',
      hint: 'Move the white points, the water level (blue), the layers and the building. Double-click a point to remove it.', toy: 'For playing and learning. Not for real projects.', warn: 'This is for playing and learning. Do not use it to design anything or to judge whether a real slope is safe: that takes a qualified engineer and tests of the ground.', method: 'Simplified Bishop method, searching for the weakest circle. The fall is a simulation to look at, not a prediction.',
      canvas: (F) => `Section through the ground. Factor of safety ${F}.`,
    },
  };
})(window);
