// Netlify-Funktion: übersetzt Deutsch <-> Ukrainisch.
// Mit DEEPL_KEY (Umgebungsvariable) über DeepL, sonst über den kostenlosen Dienst MyMemory.
// APP_CODE (Umgebungsvariable) schützt die Funktion vor fremder Nutzung.

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function viaDeepL(text, source, target, key) {
  const host = key.trim().endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const r = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${key.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: [text], source_lang: source.toUpperCase(), target_lang: target.toUpperCase() }),
  });
  if (!r.ok) throw new Error(`DeepL ${r.status}`);
  const j = await r.json();
  return j.translations?.[0]?.text ?? "";
}

async function viaMyMemory(text, source, target) {
  const parts = [];
  // MyMemory nimmt max. 500 Zeichen pro Anfrage – bei Bedarf an Satzgrenzen teilen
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

export default async (req) => {
  if (req.method !== "POST") return json({ ok: true, deepl: Boolean(process.env.DEEPL_KEY) });

  const code = process.env.APP_CODE;
  if (code && req.headers.get("x-app-code") !== code) return json({ error: "Zugangscode falsch" }, 401);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Ungültige Anfrage" }, 400);
  }
  const text = String(body.text ?? "").trim().slice(0, 2000);
  const source = body.source === "uk" ? "uk" : "de";
  const target = source === "de" ? "uk" : "de";
  if (!text) return json({ text: "", via: "none" });

  const key = process.env.DEEPL_KEY;
  if (key) {
    try {
      return json({ text: await viaDeepL(text, source, target, key), via: "DeepL" });
    } catch (e) {
      console.log("DeepL fehlgeschlagen, nehme MyMemory:", e.message);
    }
  }
  try {
    return json({ text: await viaMyMemory(text, source, target), via: "Basis" });
  } catch (e) {
    return json({ error: "Übersetzung nicht möglich: " + e.message }, 502);
  }
};

export const config = { path: "/api/translate" };
