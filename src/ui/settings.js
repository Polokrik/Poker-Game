// Applique les réglages gardés dans le profil, et le bouton qui coupe ou remet le son.
import { tr } from '../lang.js';
import { glyph } from './art.js';
import { $$, h } from './dom.js';
import { setMusic } from './music.js';
import { P, save } from './profile.js';
import { setHaptics, setSound, sfx } from './sfx.js';

export function applySettings() {
  const S = P.set;
  document.documentElement.dataset.tapis = S.tapis;
  setSound(S.son, S.volume); setHaptics(S.vibre); setMusic(S.son ? S.volMus : 0);
  $$('.mute').forEach(face);
}
function face(b) {
  b.innerHTML = glyph(P.set.son ? 'son' : 'muet'); b.setAttribute('aria-pressed', String(!P.set.son));
  b.title = P.set.son ? tr('Mute', 'Couper le son') : tr('Turn the sound on', 'Remettre le son'); b.setAttribute('aria-label', tr('Mute', 'Couper le son'));
}
/** Le son et la musique, d'un seul geste, depuis n'importe quel écran. */
export function muteBtn() {
  const b = h('button.btn.quiet.ic.mute', { onclick: () => { P.set.son = !P.set.son; save(); applySettings(); sfx('clic'); } });
  face(b); return b;
}
