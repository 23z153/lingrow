/* ==========================================================================
   LinGrow AI — Ignis mascot component (original inline SVG)
   States: idle | listening | thinking | cheering | encouraging | empty
   Animated purely with CSS (see css/components.css). No libraries, GIFs or emoji.
   Usage: Ignis.render('cheering', 96)  →  <svg …>
   ========================================================================== */

window.Ignis = (function () {
  const body = (extra = '') => `
    <g class="ig-body">
      <path class="ig-wing ig-wing--left" d="M36 62 q-16 -13 -25 0 q12 1 17 13 z" fill="var(--color-btn-edge)" opacity=".9"/>
      <path class="ig-wing ig-wing--right" d="M84 62 q16 -13 25 0 q-12 1 -17 13 z" fill="var(--color-btn-edge)" opacity=".9"/>
      <path class="ig-tail" d="M86 88 q16 4 14 17 q-9 1 -15 -9" fill="var(--color-btn)"/>
      <path d="M101 103 l8 -3 l1 8 z" fill="var(--color-reward)"/>
      <ellipse cx="60" cy="76" rx="29" ry="25" fill="var(--color-btn)"/>
      <ellipse cx="60" cy="84" rx="17" ry="13" fill="#F4F2FF" opacity=".92"/>
      <ellipse cx="45" cy="99" rx="9" ry="6" fill="var(--color-btn-edge)"/>
      <ellipse cx="75" cy="99" rx="9" ry="6" fill="var(--color-btn-edge)"/>
      <ellipse cx="60" cy="47" rx="25" ry="21" fill="var(--color-btn)"/>
      <path d="M39 31 q-6 -11 1 -15 q6 7 6 13" fill="var(--color-reward)"/>
      <path d="M81 31 q6 -11 -1 -15 q-6 7 -6 13" fill="var(--color-reward)"/>
      <ellipse cx="60" cy="55" rx="13" ry="9" fill="#8B7BF0"/>
      <circle cx="55" cy="53" r="1.4" fill="#1B1B3A" opacity=".6"/>
      <circle cx="65" cy="53" r="1.4" fill="#1B1B3A" opacity=".6"/>
      <ellipse cx="47" cy="57" rx="4" ry="2.4" fill="var(--color-error)" opacity=".18"/>
      <ellipse cx="73" cy="57" rx="4" ry="2.4" fill="var(--color-error)" opacity=".18"/>
      ${extra}
    </g>`;

  const eyes = () => `
    <g class="ig-eye">
      <ellipse cx="49" cy="45" rx="6.4" ry="7.4" fill="#fff"/>
      <circle class="ig-pupil" cx="50" cy="46" r="3.3" fill="#1B1B3A"/>
    </g>
    <g class="ig-eye">
      <ellipse cx="71" cy="45" rx="6.4" ry="7.4" fill="#fff"/>
      <circle class="ig-pupil" cx="72" cy="46" r="3.3" fill="#1B1B3A"/>
    </g>
    <rect class="ig-lid" x="42" y="37" width="14" height="16" rx="7" fill="var(--color-btn)"/>
    <rect class="ig-lid" x="64" y="37" width="14" height="16" rx="7" fill="var(--color-btn)"/>`;

  const mouth = (d = 'M52 59 q8 5 16 0') =>
    `<path d="${d}" stroke="#1B1B3A" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

  function render(state = 'idle', size = 120) {
    let extra = '';
    let mouthPath = mouth();

    if (state === 'listening') {
      extra = '<circle class="ig-sound-ring" cx="60" cy="46" r="30"/><circle class="ig-sound-ring" cx="60" cy="46" r="30"/>';
      mouthPath = mouth('M56 59 q4 4 8 0');
    } else if (state === 'thinking') {
      extra = `
        <circle class="ig-puff" cx="60" cy="22" r="5"/>
        <circle class="ig-puff" cx="68" cy="18" r="6.5"/>
        <circle class="ig-puff" cx="54" cy="16" r="4"/>
        <circle class="ig-thought-dot" cx="46" cy="20" r="2"/>
        <circle class="ig-thought-dot" cx="54" cy="20" r="2"/>
        <circle class="ig-thought-dot" cx="62" cy="20" r="2"/>`;
      mouthPath = mouth('M55 59 q5 2 10 0');
    } else if (state === 'cheering') {
      extra = `
        <path class="ig-spark" d="M24 34 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z"/>
        <path class="ig-spark" d="M98 28 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 z"/>
        <path class="ig-spark" d="M92 76 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z"/>`;
      mouthPath = mouth('M50 58 q10 10 20 0');
    } else if (state === 'encouraging') {
      extra = `
        <ellipse class="ig-glow" cx="60" cy="66" rx="46" ry="40" fill="var(--color-success)" opacity=".2"/>
        <path class="ig-paw" d="M74 82 q10 -6 14 2 q-8 6 -16 2" fill="var(--color-btn-edge)"/>`;
      mouthPath = mouth('M53 59 q7 6 14 0');
    } else if (state === 'empty') {
      extra = `
        <text class="ig-zzz" x="92" y="34" font-size="13">z</text>
        <text class="ig-zzz" x="98" y="26" font-size="16">z</text>
        <text class="ig-zzz" x="106" y="16" font-size="19">Z</text>`;
      mouthPath = mouth('M56 59 q4 2 8 0');
    }

    return `<svg class="ig ig--${state}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Ignis ${state}">
      ${body(extra)}
      ${eyes()}
      ${mouthPath}
    </svg>`;
  }

  const STATES = ['idle', 'listening', 'thinking', 'cheering', 'encouraging', 'empty'];

  return { render, STATES };
})();
