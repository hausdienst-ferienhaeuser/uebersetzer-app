# Übersetzer DE ⇄ UA

Web-App für Gespräche Deutsch ↔ Ukrainisch oder Deutsch ↔ Englisch (umschaltbar mit 🌐) mit Spracheingabe, automatischer Spracherkennung, Live-Übersetzung und Vorlesen.

## Inhalt
- `public/` – die App (index.html, Icons, Manifest)
- `netlify/functions/translate.mjs` – Übersetzungs-Funktion (DeepL, OpenAI oder kostenloser Basis-Dienst)
- `netlify/functions/transcribe.mjs` – automatische Spracherkennung über OpenAI (gpt-transcribe)
- `netlify/lib/core.mjs` – gemeinsame Bausteine der Funktionen
- `netlify.toml` – Netlify-Einstellungen

## Umgebungsvariablen in Netlify
- `APP_CODE` – selbst gewählter Zugangscode (Pflicht, sonst kann jeder die App nutzen)
- `DEEPL_KEY` – optional, DeepL-API-Schlüssel (bessere Qualität, 500.000 Zeichen/Monat gratis)
- `OPENAI_KEY` – optional, OpenAI-API-Schlüssel: schaltet die automatische Spracherkennung (Deutsch/Ukrainisch) frei und übersetzt besser als der Basis-Dienst
- `MYMEMORY_EMAIL` – optional, erhöht das Gratis-Limit des Basis-Dienstes

Ohne `DEEPL_KEY` übersetzt die App über MyMemory (kostenlos, ca. 5.000 Zeichen pro Tag).
