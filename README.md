# Hold'em Academy / Hold'em Académie

*Learn Texas Hold'em by playing it: a table with five opponents who each have their own style, a coach, a review of your decisions after every hand, a short course, drills, and a poker roguelike. Free, no ads, play chips only. The app is in English by default; French is one tap away. The rest of this file is in French.*

Apprendre le Texas Hold'em en y jouant. Une table contre cinq adversaires qui ont chacun leur caractère, un coach qui explique le choix idéal à votre place, une revue de vos décisions après chaque main, un cours court et des exercices.

**Jouer : https://polokrik.github.io/Poker-Game/** (téléphone et PC, installable, hors ligne). En anglais par défaut, en français avec le bouton « FR » en haut de page ou dans les options.

Deux onglets : **Jouer**, avec un jeu par ligne (Texas Hold'em, Carte mère, Solitaire), et **Apprendre**, avec la prochaine étape et quatre piles qui montent de l'as au roi (table, cours, exercices, quiz).

- **Table** : quatre niveaux (Découverte, Club, Semi-pro, Pro) ou vos cinq adversaires au choix. Touchez un joueur pour voir ses habitudes et deviner son profil. Le bouton du donneur avance d'une place à chaque main : votre position change donc à chaque main, comme à une vraie table.
- **Cours** : six chapitres et les grands coups de l'histoire du poker.
- **Exercices** : mains de départ, calculs, grilles, situations de la plus fréquente à la plus rare, simulateur, probabilités.
- **Quiz** par chapitre.
- **Mode spécial, Carte mère** : un roguelike de poker. Six cartes, un flop ; abattre tôt rapporte plus, attendre améliore la main. Huit disques à nettoyer, 47 extensions.
- **Solitaire** : la patience classique (Klondike), une ou trois cartes à la fois, au toucher ou en glissant. Pour la détente : elle n'apprend pas le poker.

Les jetons sont fictifs : rien ne se gagne, rien ne s'achète à la table.

## Les adversaires
| Profil | Façon de jouer |
| --- | --- |
| Novice | joue trop de mains, suit avec presque tout |
| Prudent | attend les bonnes cartes, abandonne vite |
| Tête brûlée | relance sans arrêt, s'énerve quand elle perd un gros pot |
| Régulier | joue peu et bien, mais de façon prévisible |
| Semi-pro | ouvre comme les pros, estime votre main d'après vos mises |
| Pro | calcule l'équilibre en tête-à-tête et penche vers vos défauts |

**D'où vient leur jeu.** Des 10 000 mains publiées de l'expérience Pluribus (Brown et Sandholm, *Science*, 2019), où une IA affrontait des professionnels à six. `scripts/entrainer-bots.mjs` en tire les fréquences avant le flop et un petit modèle des mises après le flop (`src/poker/data.js`, 9 Ko). Le même modèle, lu à l'envers, sert à estimer la main d'un joueur d'après ses mises (`reads.js`). Le pro ajoute un solveur (CFR+, `solver.js`).

**Ils ne trichent pas.** Un test échange les cartes cachées et vérifie qu'aucune décision ne change.

**Leurs limites.** Le pro n'est pas Pluribus : il résout un seul tour d'enchères, à deux joueurs ; à trois ou plus, il joue comme le semi-pro. Un bon joueur humain le battra sans doute.

**Leur niveau, mesuré.** Trois contre trois, mêmes cartes distribuées à chaque place, en grosses blinds gagnées pour 100 mains (marge à 95 %) :

| Duel | Résultat |
| --- | --- |
| Régulier contre novice | +15,6 ± 5,3 |
| Semi-pro contre régulier | +4,2 ± 2,0 |
| Pro contre régulier | +11,6 ± 7,1 |
| Semi-pro contre tête brûlée | +23,3 ± 7,8 |
| Tête brûlée contre régulier | +11,3 ± 5,5 |
| Pro contre semi-pro | +2,5 ± 4,5 : **avance non prouvée** |

Le pro mesuré ici est la version allégée du calcul ; celle de la table réfléchit deux fois plus longtemps.

## Le coach
Il donne le choix idéal à votre place, d'après la théorie des jeux, et pourquoi : la position et l'initiative, puis le rôle de la main (valeur, main moyenne, tirage, bluff), puis le prix. Il suppose des adversaires solides et **ignore leurs habitudes**, qui sont sur leur fiche (`src/poker/theory.js` pour le calcul, `coach.js` pour les mots).

- **Avant le flop** : les fréquences des pros à chaque place. Si des joueurs ont seulement suivi, il relance plus gros, avec moins de mains.
- **Après le flop, à deux** : l'équilibre du tour d'enchères (CFR+), tempéré par ce que les pros font dans la même situation.
- **À trois ou plus** : l'usage des pros, corrigé par les chances et la cote. Aucun équilibre n'est calculé.
- **La revue** compare vos décisions à ces fréquences : une action qui se défend une partie du temps n'est pas une erreur.

**Ce que gagne un joueur qui suit le conseil à la lettre**, en grosses blinds pour 100 mains (marge à 95 %) :

| Table | Coach 2.1 (lisait les habitudes) | Coach 2.2 (théorie) |
| --- | --- | --- |
| Découverte | +184 ± 16 | +83 ± 13 |
| Club | +35 ± 11 | +29 ± 10 : écart non prouvé |
| Semi-pro | +3 ± 10 | +22 ± 10 |

La théorie rapporte plus contre de bons joueurs, et **moins contre des débutants** : elle bluffe des gens qui ne se couchent pas. C'est le prix d'un jeu équilibré. Pour profiter d'un défaut précis, il faut lire la fiche du joueur.

## Le solitaire
Une donne n'est proposée que si le programme lui a trouvé une solution (`src/solitaire/solver.js`). La même recherche donne les indices et finit la partie quand plus rien n'est caché : **les indices connaissent donc les cartes cachées**. Quand elle ne trouve rien, la partie n'est pas forcément perdue, elle a seulement arrêté de chercher.

## Les sons et la musique
- **Effets** : de vraies prises de cartes et de jetons (`assets/sons.mp3`, 215 Ko), tirées au hasard parmi plusieurs et placées à gauche ou à droite selon le joueur. Plus la mise est grosse, plus on entend de jetons. Les notes sont synthétisées (`src/ui/sfx.js`).
- **Musique** : douze morceaux, une ambiance par jeu (`src/ui/music.js`). Elle se tait dans « Apprendre », pour laisser lire. Un morceau se télécharge à la première écoute (0,6 à 2,5 Mo) et reste disponible hors ligne ; aucun ne se charge si le navigateur est en économie de données.
- **Réglages** : le haut-parleur en haut de chaque écran coupe tout ; les options séparent effets et musique.

Tout est en **CC0**, donc utilisable dans une application payante : titres, auteurs et liens dans [`assets/music/SOURCES.md`](assets/music/SOURCES.md).

## Développer
```bash
npm install
npm start            # http://localhost:8080
npm test             # règles, adversaires, coach, cours, mode spécial, solitaire
npm run build        # www/ : le site
npm run test:ui      # parties jouées au clic sur 4 écrans, à partir de www/ (demande Playwright) ; LANGUE=fr pour le français
npm run bots 6000 novice,prudent,tete,regulier,semi,pro -- --vite   # mesure le niveau des adversaires
npm run simulate 40 standard 0                                      # équilibrage du mode spécial
node scripts/entrainer-bots.mjs <phh-dataset/data/pluribus>         # refait src/poker/data.js
node scripts/icones.cjs                                             # refait les icônes
node scripts/sons.mjs <dossier des originaux>                       # refait les effets et les musiques (demande ffmpeg)
```
Modules ES sans bundler. `src/poker/` : le Hold'em, ses adversaires et le cours. `src/core/` : les règles du mode spécial. `src/solitaire/` : celles du solitaire. Aucun des trois ne touche à la page. `src/ui/` : tout ce qui s'affiche et s'entend.

**Langues.** Chaque texte s'écrit sur place dans les deux langues, `tr('English', 'français')` (`src/lang.js`) ; le cours et le quiz ont un fichier par langue (`content.en.js`, `content.fr.js`). La langue est lue au chargement, donc en changer recharge la page. Les parties sauvegardées ne contiennent que des codes : une main commencée dans une langue continue dans l'autre. `tests/lang.test.mjs` vérifie qu'il ne reste pas de français dans la version anglaise et que les deux cours disent les mêmes chiffres.

Chaque push sur `main` lance les tests, puis publie le site.

## Application Android
```bash
npm run app                            # construit www/ et synchronise android/
cd android && ./gradlew assembleDebug  # JDK 21, SDK Android 36
```
Un APK de test est compilé à chaque push (onglet Actions, « APK de test »).

### Publier sur Google Play
1. Créer un compte développeur et une application. L'identifiant actuel est `io.github.polokrik.cartemere`, hérité du premier nom : **il devient définitif à la première publication**, changez-le avant si vous le voulez.
2. Générer une clé et la garder hors du dépôt : `keytool -genkey -v -keystore holdem.jks -keyalg RSA -keysize 2048 -validity 10000 -alias holdem`.
3. Créer `android/keystore.properties` (ignoré par git) avec `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.
4. `cd android && ./gradlew bundleRelease`, puis envoyer l'AAB en test interne.
5. Créer le produit intégré **`version_complete`** (achat unique) et le tester avec un compte testeur de licence.
6. Remplir le questionnaire de classification d'âge. **Le poker simulé et un cours de poker mènent probablement à une classification adulte**, et certains pays restreignent ces jeux même sans argent réel.

### iOS
Pas encore construit : il faut un Mac avec Xcode et un compte Apple Developer. `npm i @capacitor/ios && npx cap add ios` fournit le projet.

## Monétisation
Gratuit : la table, tous les adversaires, le cours, les exercices et une partie entière du mode spécial. La **version complète** (achat unique, 3,99 € prévus) ajoute au mode spécial quatre jeux de cartes, deux difficultés et la partie sans fin, ainsi que trois couleurs de tapis. Pas de publicité, pas de jetons à vendre.

Sur le site, il n'y a pas de paiement : la clé de test `TREFLE-2001` ouvre la version complète. Ce n'est pas un secret, le code est public.

## Limites connues
- Le coach suppose des adversaires solides. Les chances qu'il annonce sont fausses de 2 à 3 points en moyenne selon la table, et jusqu'à 7 (mesuré sur 10 000 décisions).
- Son équilibre ne porte que sur un tour d'enchères, avec quelques tailles de mise. Ce n'est pas un solveur professionnel : ses fréquences bougent de 5 points environ d'un calcul à l'autre.
- L'équilibrage du mode spécial est mesuré par un joueur automatique : environ 37 % de victoires en Normal, 19 % en Expert, 3 % pour qui achète au hasard.
- L'achat intégré n'a jamais été exécuté contre un vrai store, et l'APK n'a pas été essayé sur un téléphone.
- Les musiques et les effets ont été choisis et réglés sur des mesures (volume, tempo, ressemblance avec une description), pas à l'oreille.
- La version anglaise n'a pas été relue par une personne de langue maternelle anglaise.
- Les noms « Hold'em Academy », « Hold'em Académie », « Motherboard » et « Carte mère » n'ont pas été vérifiés auprès des stores ni des marques.

## Crédits
Mains de Pluribus : [phh-dataset](https://github.com/uoftcprg/phh-dataset) (licence MIT, Universal, Open, Free, and Transparent Computer Poker Research Group), d'après N. Brown et T. Sandholm, *Superhuman AI for multiplayer poker*, Science, 2019. Icônes : [Tango Desktop Project](http://tango.freedesktop.org/) (domaine public). Polices : Istok Web et Besley (SIL OFL 1.1, voir `assets/fonts/LICENCES.txt`). Bruits de cartes et de jetons : [Kenney](https://kenney.nl). Musiques : omfgdude, Spring Spring, TAD, Joth, Pro Sensory, congusbongus, Cleyton Kauffman et MintoDog, sur OpenGameArt (CC0). Cartes : dessinées pour le jeu. Projet indépendant, sans lien avec Microsoft ni avec les auteurs de Balatro. Code sous licence MIT.
