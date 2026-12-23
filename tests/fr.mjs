// À importer en premier : les modules du jeu se chargent alors en français.
globalThis.localStorage = { getItem: k => (k === 'ha:lang' ? '"fr"' : null) };
