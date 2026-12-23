// La langue : anglais par défaut, français au choix. Elle est lue une fois au chargement ; en changer recharge la page.
// Rien de ce qui est sauvegardé ne contient de texte : une partie commencée dans une langue se poursuit dans l'autre.
const saved = () => { try { return JSON.parse(globalThis.localStorage.getItem('ha:lang')); } catch { return null; } };
export const LANG = saved() === 'fr' ? 'fr' : 'en';
/** tr('Close', 'Fermer') : le texte dans la langue choisie. */
export const tr = (en, fr) => (LANG === 'fr' ? fr : en);
/** « 25% » ou « 25 % ». */
export const pc = n => n + tr('%', ' %');
/** 2.5 ou 2,5. */
export const dot = n => String(n).replace('.', tr('.', ','));
