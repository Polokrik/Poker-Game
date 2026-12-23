// Petits réglages et résultats du poker et des cours (préfixe « ha: », gardé depuis la première version du site).
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('ha:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ha:' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  clear() { try { Object.keys(localStorage).filter(k => k.startsWith('ha:') && k !== 'ha:lang').forEach(k => localStorage.removeItem(k)); } catch { /* rien à effacer */ } }
};
