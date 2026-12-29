// Netlify-Funktion: nimmt eine Sprachaufnahme entgegen, erkennt Deutsch oder Ukrainisch
// (OpenAI gpt-transcribe) und liefert Text, Sprache und Übersetzung zurück.
import { json, checkCode, openaiKey, translateText, detectLang } from "../lib/core.mjs";

const EXT = { "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/wav": "wav" };

async function callOpenAI(audio, type, key, withHints, pair) {
  const model = process.env.OPENAI_STT_MODEL || "gpt-transcribe";
  const fd = new FormData();
  fd.append("file", new Blob([audio], { type }), `aufnahme.${EXT[type] || "webm"}`);
  fd.append("model", model);
  if (withHints) {
    if (model === "gpt-transcribe") { fd.append("languages[]", "de"); fd.append("languages[]", pair); }
    fd.append("prompt", pair === "en"
      ? "Gespräch auf Deutsch oder Englisch. Conversation in German or English."
      : "Gespräch auf Deutsch oder Ukrainisch über Ferienhaus, Reinigung, Betten, Bad, Küche. Розмова німецькою або українською.");
  }
  return fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: fd,
  });
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Nur POST" }, 405);
  if (!checkCode(req)) return json({ error: "Zugangscode falsch" }, 401);
  const key = openaiKey();
  if (!key) return json({ error: "Kein OpenAI-Schlüssel (OPENAI_KEY) in Netlify hinterlegt." }, 501);

  const type = (req.headers.get("content-type") || "audio/webm").split(";")[0].trim();
  const pair = req.headers.get("x-pair") === "en" ? "en" : "uk";
  const audio = await req.arrayBuffer();
  if (audio.byteLength < 800) return json({ text: "" });
  if (audio.byteLength > 5_500_000) return json({ error: "Aufnahme zu lang" }, 413);

  let r = await callOpenAI(audio, type, key, true, pair);
  if (r.status === 400) r = await callOpenAI(audio, type, key, false, pair);   // falls Hinweise nicht akzeptiert werden
  if (!r.ok) {
    const t = (await r.text()).slice(0, 300);
    console.log("Transkription fehlgeschlagen:", r.status, t);
    return json({ error: r.status === 401 ? "OpenAI-Schlüssel ungültig." : r.status === 429 ? "OpenAI-Guthaben leer oder Limit erreicht." : `Spracherkennung fehlgeschlagen (${r.status}).` }, 502);
  }
  const j = await r.json();
  const text = String(j.text || "").trim();
  if (!text) return json({ text: "" });

  const lang = detectLang(text, pair, j.languages || j.language || []);
  const target = lang === "de" ? pair : "de";
  try {
    const t = await translateText(text, lang, target);
    return json({ text, lang, translation: t.text, via: t.via === "OpenAI" ? "OpenAI" : t.via + " + OpenAI" });
  } catch (e) {
    return json({ error: "Übersetzung nicht möglich: " + e.message }, 502);
  }
};

export const config = { path: "/api/transcribe" };
