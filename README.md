# Markdown vers PDF

Application web qui transforme un fichier **Markdown** en **PDF**.
Le rendu HTML/CSS est généré sur mesure par une **IA locale** (via Ollama),
selon un thème et des réglages de style choisis par l'utilisateur, puis exporté
en PDF avec html2pdf.js.

## Modèle d'IA utilisé

- **Mistral 7B** (via [Ollama](https://ollama.com)) — défini dans `app.js`
  (constante `MODEL`).

## Prérequis

1. [Ollama](https://ollama.com) installé.
2. Le modèle téléchargé :
   ```bash
   ollama pull mistral
   ```
3. Ollama en service (souvent déjà actif) :
   ```bash
   ollama serve
   ```

## Lancer l'application

⚠️ Ne pas ouvrir `index.html` en `file://` (Ollama bloquerait l'appel — CORS).
Servir le dossier depuis `localhost` :

```bash
cd MD-to-PDF
python3 -m http.server 8000
```

Puis ouvrir **http://localhost:8000**.

> Si l'appel échoue malgré tout, autoriser l'origine côté Ollama :
> ```bash
> OLLAMA_ORIGINS="http://localhost:8000" ollama serve
> ```

## Utilisation

1. Tapez du Markdown dans l'éditeur (un exemple est préchargé) ou importez un
   `.md` (bouton « Importer » ou glisser-déposer dans l'éditeur).
2. Réglez le style dans la barre latérale (thème, couleur d'accent, bordures,
   zébré, typographie).
3. Cliquez sur **Générer l'aperçu (IA)** — le rendu s'affiche en streaming.
4. Cliquez sur **Télécharger PDF**.

L'icône `</>` en haut à droite de l'aperçu bascule entre le rendu et le code
HTML/CSS généré.

## Fonctionnement (les étapes techniques)

1. **Lecture du fichier** — API `FileReader` pour extraire le texte brut du `.md`.
2. **Prompt + IA** — un prompt système demande à Mistral de convertir le Markdown
   en HTML sémantique (`<table>`, `<thead>`, `<tbody>`, listes, citations…) ;
   la réponse est lue en **streaming** depuis l'API Ollama.
3. **Aperçu isolé** — le HTML généré est injecté dans `#preview`. Tout `<style>`
   produit par l'IA est re-scopé par le code (`scopeCss`) pour ne pas affecter
   l'interface. Les réglages de style (thème, accent, bordures…) sont appliqués
   de façon **déterministe et instantanée** par-dessus le rendu IA.
4. **Export PDF** — html2pdf.js cible une copie de `#preview` à largeur A4.

## Fichiers

| Fichier                     | Rôle                                             |
|-----------------------------|--------------------------------------------------|
| `index.html`                | Structure et interface                           |
| `style.css`                 | Style de l'app + socle garanti du rendu          |
| `app.js`                    | Éditeur, FileReader, appel Ollama, style, export |
