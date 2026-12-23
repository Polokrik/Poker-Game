# Carte mère

Un roguelike de poker Hold'em qui se joue sur un faux PC de 2001. Vous nettoyez huit disques infectés en abattant des mains, vous branchez des extensions sur la carte mère, et vous décidez à chaque main s'il vaut mieux abattre au flop ou attendre la rivière.

**Jouer : https://polokrik.github.io/Poker-Game/** (téléphone et PC, installable, hors ligne)

## Règles en une minute
- Six cartes privées, un flop. Choisissez **exactement deux** cartes ; la meilleure main de cinq avec le tableau compte.
- Abattre au **flop** multiplie par 2, à la **turn** par 1,5, à la **river** par 1. Attendre améliore la main, mais coûte de la vitesse : c'est tout le jeu.
- Quatre mains et trois défausses par niveau. Trois niveaux par disque (fichier, dossier, virus avec une contrainte), huit disques de C:\ à J:\.
- Entre les niveaux, la boutique vend des extensions, des utilitaires qui modifient vos cartes, des mises à jour de combinaisons et du matériel.

Aucune mise, aucun jeton, aucun argent virtuel à acheter. Le poker sert de moteur, pas de casino.

## L'Académie
Le site garde l'Académie de Texas Hold'em (`academie/`) : cours, quiz, ranges, entraîneurs, table contre des bots, légendes. Ses programmes s'ouvrent depuis le bureau. Elle est **absente de l'application** : un contenu qui enseigne les jeux d'argent risque une classification 18 ans.

## Développer
```bash
npm install
npm start          # http://localhost:8080
npm test           # moteur du jeu et de l'Académie
npm run test:ui    # parties jouées au clic sur 4 écrans (Playwright, serveur lancé à côté)
npm run simulate 40 standard 0         # équilibrage : parties, jeu, difficulté (0, 1, 2)
npm run simulate -- 60 standard 0 1 --naif
npm run build      # www/ : le site
```
Modules ES sans bundler. `src/core/` contient les règles, sans DOM et testées ; `src/ui/` le bureau, les fenêtres et les animations. Le son et la musique sont synthétisés (WebAudio). Chaque push sur `main` lance les tests, puis publie le site.

## Application Android
```bash
npm run app                            # construit www/ sans l'Académie et synchronise android/
cd android && ./gradlew assembleDebug  # JDK 21, SDK Android 36
```
Un APK de test est compilé à chaque push (onglet Actions, « APK de test »).

### Publier sur Google Play
1. Créer un compte développeur et une application `io.github.polokrik.cartemere`. **L'identifiant est définitif** après la première publication.
2. Générer une clé et la garder hors du dépôt : `keytool -genkey -v -keystore carte-mere.jks -keyalg RSA -keysize 2048 -validity 10000 -alias carte-mere`.
3. Créer `android/keystore.properties` (ignoré par git) avec `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.
4. `cd android && ./gradlew bundleRelease`, puis envoyer l'AAB en test interne.
5. Créer le produit intégré **`version_complete`** (achat unique) et le tester avec un compte testeur de licence.
6. Remplir le questionnaire de classification d'âge et la déclaration de données (le jeu lui-même n’envoie aucune donnée).

### iOS
Pas encore construit : il faut un Mac avec Xcode et un compte Apple Developer. `npm i @capacitor/ios && npx cap add ios` fournit le projet.

## Monétisation
Gratuit : une partie entière, les 47 extensions, le défi du jour, deux jeux de cartes. La **version complète** (achat unique, 3,99 € prévus) ajoute quatre jeux de cartes, les modes Expert et Surchauffe, la partie sans fin et trois thèmes. Pas de publicité, pas de monnaie payante.

Sur le site, il n'y a pas de paiement : la clé de test `TREFLE-2001` ouvre la version complète. Ce n'est pas un secret, le code est public.

## Limites connues
- L'équilibrage est mesuré par un joueur automatique, pas par des humains : environ 37 % de victoires en Normal et 19 % en Expert pour un joueur attentif, 3 % en Normal pour un joueur qui achète au hasard (32 à 60 parties par mesure, donc à quelques points près).
- L'achat intégré n'a jamais été exécuté contre un vrai store.
- L'APK compile, mais n'a pas été essayé sur un téléphone.
- Le nom « Carte mère » n'a pas été vérifié auprès des stores ni des marques.

## Crédits
Icônes : [Tango Desktop Project](http://tango.freedesktop.org/) (domaine public). Polices : Istok Web, Fira Sans et DSEG (SIL OFL 1.1, voir `assets/fonts/LICENCES.txt`). Cartes, fond d'écran, sons et musique : faits pour le jeu. Projet indépendant, sans lien avec Microsoft ni avec les auteurs de Balatro. Code sous licence MIT.
