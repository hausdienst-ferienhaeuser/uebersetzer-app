// Gemeinsame Bausteine für die Netlify-Funktionen der Übersetzer-App.
// Reihenfolge der Übersetzung: DeepL (DEEPL_KEY) → OpenAI (OPENAI_KEY) → MyMemory (kostenlos).

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export function checkCode(req) {
  const code = process.env.APP_CODE;
  return !code || req.headers.get("x-app-code") === code;
}

export const openaiKey = () => (process.env.OPENAI_KEY || process.env.OPENAI_API_KEY || "").trim();

async function viaDeepL(text, source, target, key) {
  const host = key.trim().endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const r = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${key.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: [text], source_lang: source.toUpperCase(), target_lang: target === "en" ? "EN-GB" : target.toUpperCase() }),
  });
  if (!r.ok) throw new Error(`DeepL ${r.status}`);
  const j = await r.json();
  return j.translations?.[0]?.text ?? "";
}

const NAMES = { de: "German", uk: "Ukrainian", en: "English" };
export const LANGS = ["de", "uk", "en"];

async function viaOpenAI(text, source, target, key) {
  const model = process.env.OPENAI_TEXT_MODEL || "gpt-5.4-mini";
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            `You are an interpreter in everyday conversations (for example with staff or guests of holiday homes). ` +
            `Translate the user's text from ${NAMES[source]} to ${NAMES[target]}. Keep it natural and spoken, keep the meaning exact. ` +
            `Output only the translation, nothing else.`,
        },
        { role: "user", content: text },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const out = j.choices?.[0]?.message?.content?.trim();
  if (!out) throw new Error("OpenAI: leere Antwort");
  return out;
}

async function viaMyMemory(text, source, target) {
  const parts = [];
  let rest = text;
  while (rest.length > 450) {
    let cut = Math.max(rest.lastIndexOf(". ", 450), rest.lastIndexOf("? ", 450), rest.lastIndexOf("! ", 450), rest.lastIndexOf(", ", 450));
    if (cut < 100) cut = rest.lastIndexOf(" ", 450);
    if (cut < 1) cut = 450;
    parts.push(rest.slice(0, cut + 1));
    rest = rest.slice(cut + 1);
  }
  if (rest.trim()) parts.push(rest);
  const email = process.env.MYMEMORY_EMAIL ? `&de=${encodeURIComponent(process.env.MYMEMORY_EMAIL)}` : "";
  const out = [];
  for (const p of parts) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(p.trim())}&langpair=${source}|${target}${email}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`MyMemory ${r.status}`);
    const j = await r.json();
    if (j.responseStatus && Number(j.responseStatus) !== 200) throw new Error(`MyMemory: ${j.responseDetails || j.responseStatus}`);
    out.push(j.responseData?.translatedText ?? "");
  }
  return out.join(" ").trim();
}

// Liefert { text, via }
export async function translateText(text, source, target) {
  if (!LANGS.includes(source)) source = "de";
  if (!LANGS.includes(target) || target === source) target = source === "de" ? "uk" : "de";
  const deepl = process.env.DEEPL_KEY;
  if (deepl) {
    try { return { text: await viaDeepL(text, source, target, deepl), via: "DeepL" }; }
    catch (e) { console.log("DeepL fehlgeschlagen:", e.message); }
  }
  const oa = openaiKey();
  if (oa) {
    try { return { text: await viaOpenAI(text, source, target, oa), via: "OpenAI" }; }
    catch (e) { console.log("OpenAI-Übersetzung fehlgeschlagen:", e.message); }
  }
  return { text: await viaMyMemory(text, source, target), via: "Basis" };
}

// Erkennt, ob ein Text Deutsch oder die Fremdsprache (uk/en) ist.
// Ukrainisch sicher an kyrillischen Buchstaben; Englisch über die Angabe der Spracherkennung,
// sonst über typische Wörter.
const DE_WORDS = /\b(der|die|das|und|ist|nicht|ich|du|wir|sie|ein|eine|mit|auf|für|bitte|heute|noch|auch|habe|hast|wie|was|wo|kannst|danke|guten|morgen|hallo)\b/gi;
const EN_WORDS = /\b(the|and|is|are|not|you|we|they|a|an|with|on|for|please|today|still|also|have|how|what|where|can|thank|thanks|good|morning|hello|this|that)\b/gi;
export function detectLang(text, pair = "uk", reported = []) {
  if (pair === "uk") return /[\u0400-\u04FF]/.test(text) ? "uk" : "de";
  const codes = (Array.isArray(reported) ? reported : [reported])
    .map(x => String(typeof x === "string" ? x : x?.language || x?.code || x?.lang || "").toLowerCase().slice(0, 2));
  if (codes.includes("en") && !codes.includes("de")) return "en";
  if (codes.includes("de") && !codes.includes("en")) return "de";
  if (/[äöüß]/i.test(text)) return "de";
  const de = (text.match(DE_WORDS) || []).length, en = (text.match(EN_WORDS) || []).length;
  return en > de ? "en" : "de";
}
