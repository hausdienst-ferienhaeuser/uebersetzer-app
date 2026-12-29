// Netlify-Funktion: übersetzt Text Deutsch <-> Ukrainisch.
import { json, checkCode, openaiKey, translateText } from "../lib/core.mjs";

export default async (req) => {
  if (req.method !== "POST") {
    return json({ ok: true, deepl: Boolean(process.env.DEEPL_KEY), openai: Boolean(openaiKey()) });
  }
  if (!checkCode(req)) return json({ error: "Zugangscode falsch" }, 401);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Ungültige Anfrage" }, 400); }
  const text = String(body.text ?? "").trim().slice(0, 2000);
  const source = ["de", "uk", "en"].includes(body.source) ? body.source : "de";
  const target = ["de", "uk", "en"].includes(body.target) ? body.target : (source === "de" ? "uk" : "de");
  if (!text) return json({ text: "", via: "none" });

  try {
    return json(await translateText(text, source, target));
  } catch (e) {
    return json({ error: "Übersetzung nicht möglich: " + e.message }, 502);
  }
};

export const config = { path: "/api/translate" };
