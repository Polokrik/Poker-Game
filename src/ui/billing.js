// Achat unique « version complète ». Dans l'app : achat intégré du store (cordova-plugin-purchase).
// Sur le web : pas de paiement, seulement une clé de test. Le web est public, cette clé n'est pas un secret.
import { tr } from '../lang.js';
import { PRODUCT_ID, TARGET } from '../config.js';
import { P, save } from './profile.js';

export const PRIX_PREVU = tr('€3.99', '3,99 €');
let store = null, product = null, listeners = [];
export const onFull = f => listeners.push(f);
function unlock() { if (P.full) return; P.full = true; save(); listeners.forEach(f => f()); }

export function initBilling() {
  if (TARGET !== 'app') return;
  const go = () => {
    const C = window.CdvPurchase; if (!C || store) return;
    store = C.store;
    const platform = C.store.defaultPlatform();
    store.register([{ id: PRODUCT_ID, type: C.ProductType.NON_CONSUMABLE, platform }]);
    store.when().productUpdated(p => { if (p.id === PRODUCT_ID) product = p; }).approved(t => t.finish()).receiptUpdated(() => { if (store.owned(PRODUCT_ID)) unlock(); });
    store.initialize([platform]).then(() => { if (store.owned(PRODUCT_ID)) unlock(); });
  };
  window.CdvPurchase ? go() : document.addEventListener('deviceready', go, { once: true });
}
export const price = () => product?.pricing?.price || (TARGET === 'app' ? null : PRIX_PREVU);
export const canBuy = () => TARGET === 'app' && !!product?.getOffer?.();
export async function buy() {
  const o = product?.getOffer?.(); if (!o) return tr('The app store is not responding. Try again later.', 'La boutique d’applications ne répond pas. Réessayez plus tard.');
  const err = await o.order();
  return err && err.code !== window.CdvPurchase.ErrorCode.PAYMENT_CANCELLED ? tr('The purchase did not go through. If you are charged anyway, tap “Restore my purchase”.', 'L’achat n’a pas abouti. Si un paiement apparaît quand même, touchez « Restaurer mon achat ».') : null;
}
export async function restore() { if (!store) return false; await store.restorePurchases(); if (store.owned(PRODUCT_ID)) unlock(); return P.full; }
export function redeem(key) { if (TARGET === 'app') return false; const ok = key.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') === 'TREFLE2001'; if (ok) unlock(); return ok; }
