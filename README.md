# comptage-nacima

Appli web pour compter les rouleaux de pièces Brink's du magasin **Mangos Créteil Soleil** et créer le PDF pour la comptabilité.

Deux façons de compter :

- **Gemini** (si une clé API Gemini est enregistrée dans l'appli) : chaque photo est envoyée à l'API Gemini (`gemini-3.8-flash`), qui renvoie un point par rouleau.
- **Détection des couleurs** (sans clé, ou si Gemini ne répond pas) : tout se passe dans le navigateur, sans IA ; les photos ne quittent pas le téléphone.

La clé Gemini n'est jamais dans ce dépôt : elle se colle dans l'appli (« Comptage par Gemini ») et reste dans le navigateur du téléphone.
Conseil : dans Google AI Studio / Google Cloud, limite la clé au site `mvtax.github.io`.

## Utilisation

1. **Importer les photos** des rouleaux.
2. L'appli repère les bandes de couleur des rouleaux et met un point sur chaque rouleau trouvé.
3. Vérifier : toucher un point pour l'enlever, toucher un rouleau oublié pour l'ajouter, ou corriger avec − / +.
   Sans Gemini, les rouleaux blancs (1 ct) et gris (2 cts) sont estimés d'après la surface des rayures qu'ils forment : à vérifier en priorité.
4. **Télécharger le PDF** (magasin : Mangos Créteil Soleil, compté par : Nacima IBERRAKEN, date du jour).

## Fichiers

- `index.html` : l'appli
- `detect.js` : détection des rouleaux par la couleur des bandes
- `pdf.js` : création du PDF
- `gemini.js` : comptage par l'API Gemini

## Comment marche la détection

- Couleurs repérées : rouge (5 cts), orange (20 cts), jaune (1 €), vert (50 cts), bleu (10 cts), violet (2 €).
- Chaque rouleau a une bande de couleur à chaque bout ; les bandes forment des colonnes.
- L'écart entre deux colonnes donne la longueur d'un rouleau, donc son diamètre
  (rapport longueur/diamètre connu pour chaque pièce), donc le nombre de rangées.
- Composition des rouleaux (Banque de France) : 1, 2 et 5 cts = 50 pièces ; 10, 20 et 50 cts = 40 pièces ; 1 € et 2 € = 25 pièces.

La détection donne une estimation (sur les photos de test : à 1 ou 2 rouleaux près par pièce) : il faut toujours vérifier les points avant de télécharger le PDF.
