# Übersetzer DE ⇄ UA

Web-App für Gespräche Deutsch ↔ Ukrainisch mit Spracheingabe, Live-Übersetzung und Vorlesen.

## Inhalt
- `public/` – die App (index.html, Icons, Manifest)
- `netlify/functions/translate.mjs` – Übersetzungs-Funktion (DeepL oder kostenloser Basis-Dienst)
- `netlify.toml` – Netlify-Einstellungen

## Umgebungsvariablen in Netlify
- `APP_CODE` – selbst gewählter Zugangscode (Pflicht, sonst kann jeder die App nutzen)
- `DEEPL_KEY` – optional, DeepL-API-Schlüssel (bessere Qualität, 500.000 Zeichen/Monat gratis)
- `MYMEMORY_EMAIL` – optional, erhöht das Gratis-Limit des Basis-Dienstes

Ohne `DEEPL_KEY` übersetzt die App über MyMemory (kostenlos, ca. 5.000 Zeichen pro Tag).
