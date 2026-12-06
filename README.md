# comptage-nacima

Appli web pour faire le comptage des rouleaux de pièces Brink's du magasin **Mangos Créteil Soleil** et créer le PDF pour la comptabilité.

Lien : https://mvtax.github.io/comptage-nacima/

## Utilisation

1. Noter le nombre de rouleaux pour chaque pièce (avec − / + ou en tapant le nombre).
2. Ajouter les photos si besoin : elles sont mises à la fin du PDF, une par page.
3. **Télécharger le PDF** (magasin : Mangos Créteil Soleil, compté par : Nacima IBERRAKEN, date du jour).

Tout se passe dans le navigateur : rien n'est envoyé sur internet.

Composition des rouleaux (Banque de France) : 1, 2 et 5 cts = 50 pièces ; 10, 20 et 50 cts = 40 pièces ; 1 € et 2 € = 25 pièces.

## Fichiers

- `index.html` : l'appli
- `pdf.js` : création du PDF

## Appli Android

Le dossier `android/` contient une petite appli Android qui affiche la même page.
À chaque modification sur `main`, GitHub Actions compile l'APK et le publie dans la Release « apk » :
https://github.com/MvTax/comptage-nacima/releases/tag/apk

Dans l'appli, le PDF est enregistré dans Téléchargements puis ouvert.
