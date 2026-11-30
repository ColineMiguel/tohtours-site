# Traduction anglaise et espagnole

Les pages `en/*.html` et `es/*.html` sont générées à partir des pages françaises.
Ne les modifiez pas à la main : modifiez la page française, puis la traduction.

- `trad1.py` (accueil et éléments communs), `trad2.py` (excursions), `trad3.py` (organisation et réceptif) :
  dictionnaires `texte français : (anglais, espagnol)`.
- `build.py` : régénère `en/` et `es/`, ajoute le sélecteur FR / EN / ES et les liens `hreflang`.

```
pip install beautifulsoup4
python3 outils/traduction/build.py
```

Le script affiche les textes français sans traduction (noms propres, numéros : normal).
Si un texte français change, ajoutez sa nouvelle version dans le dictionnaire.
