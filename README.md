# Dil Se Dashboard

Internes Tracking-Dashboard für dilsemelody.com: Käufe, Umsatz, Quiz-Funnel, was am besten verkauft, Song-Engine und Meta-Ausgaben.

- **Next.js** auf Vercel, **Supabase** als Datenbank und Login
- Alle Tage in der Zeitzone des Shops (British Columbia / Vancouver), Beträge in USD

## Einrichtung

### 1. Datenbank
Supabase → **SQL Editor** → New query → Inhalt von `supabase/schema.sql` einfügen → **Run**.
Kann jederzeit erneut ausgeführt werden.

Danach unter **Authentication → Sign In / Providers → Email**: "Allow new users to sign up" **ausschalten**.
Nutzer legst du unter **Authentication → Users → Add user** (E-Mail + Passwort, "Auto Confirm User") an.

### 2. Vercel
1. Repo auf GitHub pushen, in Vercel **Add New → Project** → Repo importieren.
2. Unter **Environment Variables** alle Werte aus `.env.example` eintragen:

| Variable | Woher |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (geheim!) |
| `SHOPIFY_STORE_DOMAIN` | `54pmtt-yf.myshopify.com` |
| `SHOPIFY_ADMIN_TOKEN` **oder** `SHOPIFY_CLIENT_ID` + `SHOPIFY_CLIENT_SECRET` | Shopify-App mit `read_orders` |
| `SHOPIFY_WEBHOOK_SECRET` | Shopify → Einstellungen → Benachrichtigungen → Webhooks (Signatur-Schlüssel) |
| `INGEST_SECRET` | selbst ausdenken (langer Zufallswert), kommt auch in n8n |
| `CRON_SECRET` | selbst ausdenken, Vercel schickt ihn beim täglichen Abgleich mit |
| `ALLOWED_ORIGINS` | wie in `.env.example` |

3. Deploy.

### 3. Quiz-Tracking einschalten
Shopify Theme-Editor → Seite mit dem Quiz → Section **Dil Se: Song quiz** → **Dashboard tracking → Tracking URL**:
`https://<deine-vercel-domain>/api/track` → Speichern.
Leer lassen = Tracking aus. Gesendet werden nur anonyme Schritte (keine Namen, E-Mails oder Geschichten). Die Team-Seite sendet nichts.

### 4. Bestellungen
- **Sofort:** Shopify → Einstellungen → Benachrichtigungen → Webhooks → Webhook erstellen:
  Ereignisse *Bestellerstellung*, *Bestellzahlung*, *Bestellaktualisierung*, *Bestellstornierung*, Format JSON,
  URL `https://<deine-vercel-domain>/api/shopify/webhook`.
- **Täglich:** Vercel ruft `/api/cron/shopify-sync` einmal am Tag auf (Erstattungen, Ad-Zuordnung).
- **Alte Bestellungen einmalig holen:** im Dashboard eingeloggt im Browser-Konsole ausführen:
  `fetch('/api/sync?days=365', { method: 'POST' }).then(r => r.json()).then(console.log)`

### 5. Song-Engine (n8n)
Im Workflow "Dil Se – Song engine" an diesen Stellen je einen HTTP-Request-Node (POST, JSON, Fehler ignorieren) an
`https://<deine-vercel-domain>/api/ingest/song` mit Header `x-dilse-key: <INGEST_SECRET>`:

| Stelle | Body |
|---|---|
| nach "Save Song Request" | `{ "songId", "status": "writing", "source", "language", "answers" }` |
| nach "Mark Song Ready" | `{ "songId", "status": "ready", "durationSec" }` |
| nach "Mark Song Failed" / Suno-Fehler | `{ "songId", "status": "failed", "error" }` |
| Delivery nach Versand | `{ "songId", "status": "delivered", "orderId" }` |

## Seiten
- **Overview:** Umsatz, Käufe, Kaufrate, Ad-Spend, Kosten pro Kauf, ROAS, Verlauf pro Tag
- **Quiz funnel:** jede Frage, wie viele sie erreichen, wo sie aussteigen, Zeit pro Frage
- **What sells:** Kaufrate nach Empfänger, Anlass, Stil, Sprache, Stimme, Kampagne, Gerät, Land
- **Songs:** gemachte Songs, Wartezeit, Fehlergründe
- **Ad spend:** täglicher Standardbetrag ab Datum + Korrektur einzelner Tage (alle eingeloggten Nutzer)

## Lokal starten
```
npm install
cp .env.example .env.local   # Werte eintragen
npm run dev
```
