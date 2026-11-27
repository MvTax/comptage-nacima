/* Comptage des rouleaux par l'API Gemini (Google).
   La clé API n'est jamais dans le dépôt : elle est collée une fois dans l'appli
   et gardée uniquement dans ce navigateur (localStorage). */
(function (global) {
  "use strict";
  const MODEL = "gemini-3.8-flash";
  const KEY_NAME = "gemini_api_key";
  const LABELS = ["0.01", "0.02", "0.05", "0.10", "0.20", "0.50", "1", "2"];

  const PROMPT = `Tu comptes des rouleaux de pièces en euros scellés (rouleaux Brink's, norme Banque de France) sur la photo d'un comptage de caisse.
Identifie chaque rouleau d'abord par ce qui est imprimé dessus, ensuite par la couleur du papier :
- "0.01" (1 centime) : papier blanc, "50 x 0,01 €", "0,5 €"
- "0.02" (2 centimes) : papier gris, "50 x 0,02 €" ; ATTENTION : des rouleaux gris marqués "1 euro" avec "2 cents" / "50 pièces de 2 cents" sont des rouleaux de 2 centimes, PAS des pièces de 1 euro
- "0.05" (5 centimes) : papier rouge, "50 x 0,05 €", "2,5 €"
- "0.10" (10 centimes) : papier bleu, "40 x 0,10 €", "4 €"
- "0.20" (20 centimes) : papier orange, "40 x 0,20 €", "8 €"
- "0.50" (50 centimes) : papier vert, "40 x 0,50 €", "20 €"
- "1" (1 euro) : papier jaune, "25 x 1 €", "25 €"
- "2" (2 euros) : papier violet, "25 x 2 €", "50 €"
Les rouleaux sont souvent regroupés sous film plastique en paquets de 10 (2 colonnes x 5 rangées), mais un paquet peut être incomplet. Il peut y avoir des rouleaux seuls, couchés ou debout. Compte chaque rouleau une seule fois, y compris les rouleaux à moitié cachés.
Donne un point au centre de CHAQUE rouleau, au format [y, x] normalisé de 0 à 1000.
Réponds uniquement avec ce JSON :
{"rolls":[{"point":[y,x],"label":"0.50"}, ...]}`;

  function getKey() { try { return localStorage.getItem(KEY_NAME) || ""; } catch { return ""; } }
  function setKey(k) { try { k ? localStorage.setItem(KEY_NAME, k.trim()) : localStorage.removeItem(KEY_NAME); } catch {} }

  function toJpegBase64(img, max = 1600) {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", 0.88).split(",")[1];
  }

  function parse(text) {
    const a = text.indexOf("{"), b = text.lastIndexOf("}");
    if (a < 0 || b < a) throw {code: "format"};
    const j = JSON.parse(text.slice(a, b + 1));
    const list = Array.isArray(j) ? j : j.rolls;
    if (!Array.isArray(list)) throw {code: "format"};
    return list.filter(r => r && Array.isArray(r.point) && r.point.length === 2 && LABELS.includes(String(r.label)))
               .map(r => ({y: Number(r.point[0]) / 1000, x: Number(r.point[1]) / 1000, coin: String(r.label)}))
               .filter(r => r.x >= 0 && r.x <= 1 && r.y >= 0 && r.y <= 1);
  }

  /* Renvoie [{x, y, coin}] avec x, y entre 0 et 1. */
  async function count(img) {
    const key = getKey();
    if (!key) throw {code: "no_key"};
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: {"Content-Type": "application/json", "x-goog-api-key": key},
        body: JSON.stringify({
          contents: [{parts: [{text: PROMPT}, {inline_data: {mime_type: "image/jpeg", data: toJpegBase64(img)}}]}],
          generationConfig: {responseMimeType: "application/json"}
        })
      });
    } catch { throw {code: "network"}; }
    if (res.status === 401 || res.status === 403) throw {code: "bad_key", status: res.status};
    if (res.status === 400) {
      const t = await res.text().catch(() => "");
      throw {code: /api.?key/i.test(t) ? "bad_key" : "http", status: 400};
    }
    if (res.status === 429) throw {code: "quota"};
    if (!res.ok) throw {code: "http", status: res.status};
    const data = await res.json();
    const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
    return parse(text);
  }

  global.GeminiCount = {count, getKey, setKey, MODEL};
})(window);
