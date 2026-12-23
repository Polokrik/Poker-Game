// Dessins d'ambiance : fond d'écran, logo, et l'assistant Trèfle.
const CLUB = 'M0-10A4.6 4.6 0 0 1 4.2-3.6 4.6 4.6 0 1 1 1.2 4C1.4 7 2 9 3.6 10H-3.6C-2 9-1.4 7-1.2 4A4.6 4.6 0 1 1-4.2-3.6 4.6 4.6 0 0 1 0-10Z';
// Un nuage en trèfle couché : trois lobes, sans la tige
const cloud = (x, y, k, o) => `<g transform="translate(${x} ${y}) scale(${k})" opacity="${o}"><circle cx="-26" cy="4" r="24"/><circle cx="26" cy="4" r="24"/><circle cy="-22" r="26"/><ellipse cy="16" rx="62" ry="13"/></g>`;

/** Collines de feutrine cousues sous un ciel de nuages en trèfle. */
export function wallpaper() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="wS" x2="0" y2="1"><stop stop-color="#2f6fd0"/><stop offset=".55" stop-color="#7db4f0"/><stop offset="1" stop-color="#d7ecfb"/></linearGradient>
    <linearGradient id="w1" x2="0" y2="1"><stop stop-color="#8fc850"/><stop offset="1" stop-color="#4f9a2f"/></linearGradient>
    <linearGradient id="w2" x2=".2" y2="1"><stop stop-color="#6fb43c"/><stop offset=".5" stop-color="#3f8a2b"/><stop offset="1" stop-color="#1f5f22"/></linearGradient>
    <filter id="wF" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 .15  0 0 0 0 0  0 0 0 .5 -.12"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
    <filter id="wB"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect width="1200" height="900" fill="url(#wS)"/>
  <g fill="#fff" filter="url(#wB)">${cloud(230, 190, 1.5, 0.95)}${cloud(720, 120, 1, 0.85)}${cloud(980, 290, 1.7, 0.9)}${cloud(520, 330, 0.8, 0.7)}${cloud(90, 380, 0.7, 0.6)}</g>
  <g filter="url(#wF)">
    <path d="M0 640C220 520 420 540 640 600S1040 640 1200 560V900H0Z" fill="url(#w1)"/>
    <path d="M0 700C260 760 470 590 760 610S1080 720 1200 700V900H0Z" fill="url(#w2)"/>
  </g>
  <path d="M0 712C260 772 470 602 760 622S1080 732 1200 712" fill="none" stroke="#d9f0a8" stroke-opacity=".75" stroke-width="3" stroke-dasharray="14 9"/>
  <path d="M0 652C220 532 420 552 640 612" fill="none" stroke="#f2ffd0" stroke-opacity=".6" stroke-width="2.4" stroke-dasharray="11 8"/></svg>`;
}

/**
 * Trèfle, l'assistant. Humeurs : calme, surpris, content, malin, inquiet, ko.
 */
export function trefle(mood = 'calme') {
  const eye = (x, inner) => `<ellipse cx="${x}" cy="-1.6" rx="2.5" ry="3" fill="#fff" stroke="#0d2a12" stroke-width=".6"/>${inner}`;
  const dot = (x, y, r = 1.25) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0d1a10"/>`;
  const EY = {
    calme: eye(-3, dot(-2.6, -1.4)) + eye(3, dot(3.4, -1.4)),
    surpris: eye(-3, dot(-3, -1.8, 0.95)) + eye(3, dot(3, -1.8, 0.95)),
    content: '<path d="M-5.4-1Q-3-4.6-.7-1M.7-1Q3-4.6 5.4-1" fill="none" stroke="#0d1a10" stroke-width="1.3" stroke-linecap="round"/>',
    malin: '<path d="M-7-3.6H7L5.8.6Q3.4 1.6 1 .4L0-1.6-1 .4Q-3.4 1.6-5.8.6Z" fill="#0d1a10"/><path d="M-5-2.8l1.6 2M2-2.8l1.6 2" stroke="#fff" stroke-width=".8"/>',
    inquiet: eye(-3, dot(-3.2, -0.6)) + eye(3, dot(2.8, -0.6)) + '<path d="M-6-5.6l3.4-1M6-5.6l-3.4-1" stroke="#0d2a12" stroke-width="1" stroke-linecap="round"/>',
    ko: '<path d="M-4.8-3.4l3.6 3.6M-1.2-3.4l-3.6 3.6M1.2-3.4l3.6 3.6M4.8-3.4l-3.6 3.6" stroke="#0d1a10" stroke-width="1.2" stroke-linecap="round"/>'
  }[mood];
  const MO = {
    calme: 'M-1.8 3.4Q0 4.6 1.8 3.4', content: 'M-2.4 2.8Q0 6 2.4 2.8Z', malin: 'M-1.6 3.6Q.6 4.4 2.2 2.8', inquiet: 'M-1.8 4.2Q0 3 1.8 4.2', ko: 'M-1.8 4.4Q0 3 1.8 4.4', surpris: 'M-.9 3.6a.9 1.1 0 1 0 1.8 0a.9 1.1 0 1 0-1.8 0Z'
  }[mood];
  return `<svg viewBox="-11.5 -11.5 23 23" aria-hidden="true"><defs><radialGradient id="tG" cx=".38" cy=".28" r=".85"><stop stop-color="#a6e27a"/><stop offset=".55" stop-color="#4aa53a"/><stop offset="1" stop-color="#1f6a27"/></radialGradient></defs>
  <path d="${CLUB}" fill="url(#tG)" stroke="#12401a" stroke-width=".9" stroke-linejoin="round"/>${EY}<path d="${MO}" fill="${mood === 'content' || mood === 'surpris' ? '#5b1420' : 'none'}" stroke="#0d1a10" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** Logo : une puce électronique frappée d'un trèfle. */
export function logo(size = 64) {
  const pins = [18, 27, 36, 45].map(v => `<path d="M${v} 2v10M${v} 52v10M2 ${v}h10M52 ${v}h10"/>`).join('');
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="lG" x2="1" y2="1"><stop stop-color="#3b4252"/><stop offset="1" stop-color="#12151c"/></linearGradient></defs><g stroke="#e0b23c" stroke-width="4" stroke-linecap="round">${pins}</g><rect x="9" y="9" width="46" height="46" rx="4" fill="url(#lG)" stroke="#0a0c10"/><path d="M12 12h40" stroke="#fff" stroke-opacity=".25"/><path d="${CLUB}" transform="translate(32 32) scale(1.55)" fill="#8fdc5c"/></svg>`;
}
