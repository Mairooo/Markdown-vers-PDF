"use strict";

const OLLAMA_URL = "http://localhost:11434/api/generate";
const MODEL = "mistral";

const md          = document.getElementById("md");
const gutter      = document.getElementById("gutter");
const dropzone    = document.getElementById("dropzone");
const fileInput   = document.getElementById("fileInput");
const editorDrop  = document.getElementById("editorDrop");
const generateBtn = document.getElementById("generateBtn");
const downloadBtn = document.getElementById("downloadBtn");
const newDocBtn   = document.getElementById("newDocBtn");
const docName     = document.getElementById("docName");
const statusEl    = document.getElementById("status");
const preview     = document.getElementById("preview");
const codeView    = document.getElementById("codeView");
const toggleCode  = document.getElementById("toggleCode");

const themeEl     = document.getElementById("theme");
const accentEl    = document.getElementById("accent");
const bordersEl   = document.getElementById("borders");
const zebraEl     = document.getElementById("zebra");
const fontEl      = document.getElementById("font");

let lastHtml = "";
let renderedSource = "";

const SAMPLE = `# Rapport trimestriel — T2 2026

Synthèse des performances commerciales du deuxième trimestre.

## Ventes par région

| Région         | Objectif (€) | Réalisé (€) | Écart   |
|----------------|-------------:|------------:|--------:|
| Europe         |      120 000 |     134 500 |  +12,1% |
| Amérique Nord  |      200 000 |     188 200 |   −5,9% |
| Asie-Pacifique |       95 000 |     110 750 |  +16,6% |
| Afrique        |       40 000 |      38 900 |   −2,8% |

## Top produits

| Produit          | Unités | Marge |
|------------------|-------:|------:|
| Abonnement Pro   |  4 210 |   68% |
| Module Analytics |  1 880 |   54% |
| Support Premium  |    920 |   72% |

## Points clés

- **Asie-Pacifique** dépasse largement son objectif.
- L'Amérique du Nord recule légèrement, à surveiller au T3.
- Marge moyenne supérieure à **60 %**.

> Prochaine revue : 15 juillet 2026.
`;

function refreshGutter() {
  const lines = md.value.split("\n").length || 1;
  let s = "";
  for (let i = 1; i <= lines; i++) s += i + "\n";
  gutter.textContent = s;
}

function markStaleIfEdited() {
  if (lastHtml && md.value !== renderedSource) {
    downloadBtn.disabled = true;
    setStatus("Markdown modifié — régénérez l'aperçu pour mettre à jour le PDF.");
  }
}

md.addEventListener("input", () => { refreshGutter(); markStaleIfEdited(); });
md.addEventListener("scroll", () => { gutter.scrollTop = md.scrollTop; });

function loadFile(file) {
  if (!file) return;
  const ok = /\.(md|markdown)$/i.test(file.name) || file.type === "text/markdown";
  if (!ok) { setStatus("Veuillez fournir un fichier .md", true); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    md.value = e.target.result;
    docName.value = file.name.replace(/\.(md|markdown)$/i, "") || "document";
    refreshGutter();
    markStaleIfEdited();
    setStatus(`Fichier importé (${md.value.length} caractères).`);
  };
  reader.onerror = () => setStatus("Erreur de lecture du fichier.", true);
  reader.readAsText(file);
}

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
});
fileInput.addEventListener("change", (e) => loadFile(e.target.files[0]));

[dropzone, editorDrop].forEach((zone) => {
  ["dragenter", "dragover"].forEach((ev) =>
    zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("is-dragover"); }));
  ["dragleave", "drop"].forEach((ev) =>
    zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("is-dragover"); }));
  zone.addEventListener("drop", (e) => loadFile(e.dataTransfer.files && e.dataTransfer.files[0]));
});

newDocBtn.addEventListener("click", () => {
  md.value = "";
  docName.value = "document";
  refreshGutter();
  preview.innerHTML = `<div class="preview__empty">Cliquez sur « Générer l'aperçu (IA) ».</div>`;
  downloadBtn.disabled = true;
  lastHtml = "";
  renderedSource = "";
  setStatus("");
  md.focus();
});

function buildPrompt() {
  const theme   = document.getElementById("theme").value;
  const accent  = document.getElementById("accent").value;
  const borders = document.getElementById("borders").value;
  const zebra   = document.getElementById("zebra").checked;
  const font    = document.getElementById("font").value;
  const extra   = document.getElementById("extra").value.trim();

  const consignes = [
    `Thème visuel : ${theme}.`,
    `Couleur d'accent : ${accent} (en-têtes de tableau, titres, liens).`,
    `Bordures de tableau : ${borders}.`,
    `Lignes alternées (zébré) : ${zebra ? "oui" : "non"}.`,
    `Typographie : ${font}.`,
    extra ? `Consignes additionnelles : ${extra}.` : "",
  ].filter(Boolean).join("\n");

  const system = `Tu es un convertisseur Markdown → HTML. Tu ne fais que CONVERTIR le texte fourni. Tu n'es PAS un générateur de contenu.

INTERDICTION D'INVENTER (règle absolue, prioritaire sur tout le reste) :
- Si une information n'est pas écrite littéralement dans le Markdown fourni, elle N'EXISTE PAS : ne l'ajoute jamais.
- N'invente AUCUN tableau, AUCUNE ligne, AUCUNE colonne, AUCUN chiffre, AUCUN produit, AUCUNE date, AUCUN paragraphe.
- La quantité de contenu en sortie doit être STRICTEMENT égale à l'entrée. Si l'entrée ne contient qu'un titre, ta sortie ne contient que ce titre.
- Ne fusionne jamais deux tableaux ; un tableau Markdown = un seul <table>.
- Recopie le texte et les cellules EXACTEMENT (ne reformule, ne traduis, ne complète rien).

EXEMPLE 1
Entrée :
# Rapport trimestriel — T2 2026
Sortie attendue (rien de plus que le titre) :
<style>#preview h1{color:#111}</style>
<h1>Rapport trimestriel — T2 2026</h1>

EXEMPLE 2
Entrée :
## Prix
| Produit | Prix |
|---------|------|
| Stylo   | 2 €  |
Sortie attendue :
<style>#preview table{border-collapse:collapse;width:100%}#preview th,#preview td{border:1px solid #ccc;padding:8px}#preview thead th{background:#22b07d;color:#fff}</style>
<h2>Prix</h2>
<table><thead><tr><th>Produit</th><th>Prix</th></tr></thead><tbody><tr><td>Stylo</td><td>2 €</td></tr></tbody></table>

STRUCTURE HTML :
- Chaque tableau Markdown devient un <table> avec <thead> (1re ligne) et <tbody>, avec <th> et <td>.
- Titres # → <h1>/<h2>…, listes - → <ul><li>, citations > → <blockquote>.
- Convertis le gras **texte** en <strong>texte</strong>.

STYLE :
- Tout le CSS dans UNE SEULE balise <style> en tête. CSS pur, aucun framework, aucune image.
- Préfixe tes sélecteurs par "#preview " (ex : "#preview table { ... }").

SORTIE :
- Réponds UNIQUEMENT avec le code (la balise <style> puis le HTML). Aucune explication, aucun bloc \`\`\`.

CONSIGNES DE DESIGN :
${consignes}`;

  return {
    model: MODEL,
    stream: true,
    system,
    prompt: `Voici le Markdown à convertir :\n\n${md.value}`,
    options: { temperature: 0 },
  };
}

generateBtn.addEventListener("click", generate);

async function generate() {
  if (!md.value.trim()) { setStatus("L'éditeur est vide.", true); return; }
  const source = md.value;
  generateBtn.disabled = true;
  downloadBtn.disabled = true;
  setStatus("Génération en cours…", false, true);
  preview.innerHTML = `<div class="preview__empty">Génération du rendu…</div>`;

  let raw = "";
  try {
    const res = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPrompt()),
    });
    if (!res.ok) throw new Error(`Ollama a répondu ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const json = JSON.parse(line);
        if (json.response) {
          raw += json.response;
          renderPreview(stripFences(raw));
        }
      }
    }

    lastHtml = stripFences(raw).trim();
    if (!lastHtml) throw new Error("Réponse vide du modèle.");
    renderPreview(lastHtml);
    renderedSource = source;
    downloadBtn.disabled = false;
    setStatus("Aperçu généré.");
  } catch (err) {
    console.error(err);
    const hint = err.message.includes("Failed to fetch")
      ? "Ollama est-il lancé (ollama serve) et la page servie depuis http://localhost ?"
      : err.message;
    setStatus("Échec : " + hint, true);
    preview.innerHTML = `<div class="preview__empty">Aucun rendu.</div>`;
  } finally {
    generateBtn.disabled = false;
  }
}

function stripFences(s) {
  return s.replace(/```[a-z]*\n?/gi, "").replace(/```/g, "");
}

function renderPreview(html) {
  preview.innerHTML = html.replace(
    /<style[^>]*>([\s\S]*?)<\/style>/gi,
    (_, css) => `<style>${scopeCss(css)}</style>`
  );
}

function scopeCss(css) {
  let out = "", i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) break;
    const selectorPart = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    if (depth !== 0) break;
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports)/i.test(selectorPart)) {
      out += `${selectorPart}{${scopeCss(body)}}`;
    } else if (/^@/.test(selectorPart)) {
      out += `${selectorPart}{${body}}`;
    } else {
      out += `${prefixSelectors(selectorPart)}{${body}}`;
    }
    i = j;
  }
  return out;
}

function prefixSelectors(selectorList) {
  return selectorList.split(",").map((sel) => {
    sel = sel.trim();
    if (!sel) return "";
    if (/^#preview\b/.test(sel)) return sel;
    if (/^(html|body|:root)\b/i.test(sel)) return sel.replace(/^(html|body|:root)\b/i, "#preview");
    return `#preview ${sel}`;
  }).filter(Boolean).join(", ");
}

downloadBtn.addEventListener("click", exportPdf);

function exportPdf() {
  if (!lastHtml) return;
  setStatus("Export du PDF…", false, true);

  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;";
  const clone = preview.cloneNode(true);
  clone.style.cssText = "width:794px;padding:36px 40px;background:#fff;box-shadow:none;border:none;box-sizing:border-box;";
  holder.appendChild(clone);

  const fit = document.createElement("style");
  fit.textContent = `
    #preview, #preview * { max-width: 100% !important; box-sizing: border-box; }
    #preview table { table-layout: fixed !important; width: 100% !important; }
    #preview th, #preview td { word-break: break-word; overflow-wrap: anywhere; }
    #preview pre { white-space: pre-wrap !important; word-break: break-word; overflow-wrap: anywhere; }
    #preview img { height: auto; }
  `;
  holder.appendChild(fit);
  document.body.appendChild(holder);

  const opt = {
    margin:      [10, 10, 10, 10],
    filename:    `${(docName.value || "document").trim()}.pdf`,
    image:       { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
    jsPDF:       { unit: "mm", format: "a4", orientation: "portrait" },
    pagebreak:   { mode: ["css", "legacy"] },
  };
  html2pdf().set(opt).from(clone).save()
    .then(() => setStatus("PDF exporté."))
    .catch((e) => setStatus("Erreur d'export : " + e.message, true))
    .finally(() => holder.remove());
}

function setStatus(msg, isError = false, busy = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("is-error", isError);
  statusEl.classList.toggle("is-busy", busy);
}

function hexToRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const THEMES = {
  minimaliste: { bg: "#ffffff", text: "#1f2328", border: "#d0d7de", headColor: "ACCENT",
    blockBg: "#f6f8fa", headFont: "", h2: "border-bottom:2px solid ACCENT;padding-bottom:.2em;", headUpper: false },
  corporate: { bg: "#ffffff", text: "#1a2230", border: "#c9d1da", headColor: "#15233b",
    blockBg: "#eef2f7", headFont: "", h2: "letter-spacing:.05em;", headUpper: true },
  sombre: { bg: "#15181f", text: "#e6e9ef", border: "#2c333f", headColor: "#ffffff",
    blockBg: "#1d222b", headFont: "", h2: "border-bottom:2px solid ACCENT;padding-bottom:.2em;", headUpper: false },
  journal: { bg: "#faf8f3", text: "#2b2620", border: "#ddd5c6", headColor: "#1a1612",
    blockBg: "#f1ece1", headFont: "Georgia, 'Times New Roman', serif", h2: "font-style:italic;", headUpper: false },
};

function computeStyle() {
  const t = THEMES[themeEl.value] || THEMES.minimaliste;
  const accent = accentEl.value;
  const [r, g, b] = hexToRgb(accent);
  const borders = bordersEl.value;
  const font = fontEl.value;

  let family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  if (font.startsWith("serif")) family = "Georgia, 'Times New Roman', serif";
  else if (font.startsWith("monospace")) family = "'SF Mono', ui-monospace, Menlo, Consolas, monospace";

  const headColor = t.headColor === "ACCENT" ? accent : t.headColor;
  const h2Extra = t.h2.replace(/ACCENT/g, accent);
  const headingFont = t.headFont ? `font-family:${t.headFont} !important;` : "";
  const upper = t.headUpper ? "#preview h2 { text-transform:uppercase; font-size:1.15em; }" : "";

  let borderRule;
  if (borders.startsWith("grille")) {
    borderRule = `#preview th, #preview td { border: 1px solid ${t.border} !important; }`;
  } else if (borders.startsWith("lignes")) {
    borderRule = `#preview th, #preview td { border: none !important; border-bottom: 1px solid ${t.border} !important; }`;
  } else {
    borderRule = "#preview th, #preview td { border: none !important; }";
  }

  const zebraTint = themeEl.value === "sombre" ? "rgba(255,255,255,0.05)" : `rgba(${r}, ${g}, ${b}, 0.10)`;
  const zebraRule = zebraEl.checked
    ? `#preview tbody tr:nth-child(even) { background: ${zebraTint} !important; }`
    : "#preview tbody tr:nth-child(even) { background: transparent !important; }";

  return `
    #preview { background: ${t.bg} !important; color: ${t.text} !important; font-family: ${family} !important; }
    #preview h1, #preview h2, #preview h3 { color: ${headColor} !important; ${headingFont} }
    #preview h2 { ${h2Extra} }
    ${upper}
    #preview a { color: ${accent} !important; }
    #preview blockquote { background: ${t.blockBg} !important; border-left: 4px solid ${accent} !important; color: inherit !important; }
    #preview pre { background: ${t.blockBg} !important; color: inherit !important; }
    #preview thead th { background: ${accent} !important; color: #fff !important; }
    ${borderRule}
    ${zebraRule}
  `;
}

const styleEl = document.createElement("style");
styleEl.id = "userStyle";
document.body.appendChild(styleEl);

function applyStyle() {
  styleEl.textContent = computeStyle();
}

[themeEl, accentEl, bordersEl, zebraEl, fontEl].forEach((el) => {
  el.addEventListener("change", applyStyle);
});
accentEl.addEventListener("input", applyStyle);

const ICON_CODE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>';
const ICON_EYE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

toggleCode.addEventListener("click", () => {
  const showCode = codeView.hasAttribute("hidden");
  if (showCode) {
    codeView.textContent = lastHtml || "Aucun rendu généré pour le moment.";
    codeView.removeAttribute("hidden");
    preview.style.display = "none";
    toggleCode.innerHTML = ICON_EYE;
    toggleCode.title = "Revenir à l'aperçu";
    toggleCode.classList.add("is-active");
  } else {
    codeView.setAttribute("hidden", "");
    preview.style.display = "";
    toggleCode.innerHTML = ICON_CODE;
    toggleCode.title = "Afficher le code HTML / CSS";
    toggleCode.classList.remove("is-active");
  }
});

md.value = SAMPLE;
refreshGutter();
applyStyle();
