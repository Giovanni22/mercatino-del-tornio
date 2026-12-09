# 🛠️ Mercatino del Tornio — E-commerce utensileria industriale

Sito e-commerce per la vendita di utensileria industriale usata e ricondizionata.
**887 prodotti** organizzati in **8 categorie**, con foto caricate da Google Drive.

## Pagine

| Pagina | Descrizione |
|---|---|
| `index.html` | Home: hero, categorie, prodotti in evidenza, contatti (telefono e WhatsApp) |
| `prodotti.html` | Catalogo con filtri, ricerca e ordinamento |
| `prodotto.html?id=pXX` | Scheda prodotto con codice articolo e articoli correlati |
| `admin.html` | Area riservata: richieste di informazioni e gestione prezzi |

> **Nessun carrello e nessun ordine online.** Il sito è un catalogo: ogni articolo
> si può solo consultare. Per informazioni (disponibilità, misure, prezzo,
> spedizione) si contatta il negozio per telefono o WhatsApp, direttamente dalla
> card/scheda del prodotto. Le vecchie URL `/carrello.html` vengono reindirizzate
> a `prodotti.html`.

## Come avviare in locale

```bash
cd negozio
node server.js
```

Apri `http://localhost:8080`.

> Non serve installare nulla: il server usa solo Node.js (≥ 18) senza dipendenze.

## Configurazione (importante)

1. **Dati del negozio** — modifica `js/config.js`:
   - telefono, email, indirizzo, WhatsApp, P.IVA.

2. **Password admin** — copia `.env.example` in `.env` e imposta `ADMIN_PASSWORD`.
   L'area admin è su `/admin.html` (password di default: `admin123`).

3. **Email di notifica** — scegli uno dei 3 metodi in `.env`:
   - **Resend** (consigliato, gratuito): `RESEND_API_KEY`
   - **Webhook** (Make/Zapier/n8n): `WEBHOOK_URL`
   - **SMTP**: richiede `npm install` (nodemailer)

   Se nessun metodo è configurato, richieste/messaggi vengono comunque
   salvati in `data/*.json` e visibili nell'admin.

## Pubblicare online

### Opzione A — Render.com (consigliata, backend + email inclusi)
1. Crea un repository GitHub con la cartella `negozio`.
2. Su [render.com](https://render.com) → **New → Blueprint** → seleziona il repo.
   (il file `render.yaml` è già pronto)
3. Imposta le variabili d'ambiente (`ADMIN_PASSWORD`, `RESEND_API_KEY`…).

> ⚠️ Sul piano gratuito di Render il filesystem è temporaneo: i file in `data/`
> possono azzerarsi a ogni riavvio. Per non perdere le richieste, configura **Resend**
> (o un webhook): ogni richiesta viene così inoltrata via email in tempo reale.

### Opzione B — Solo frontend statico (senza backend)
Il sito funziona anche da solo (catalogo statico + contatti via telefono/WhatsApp).
- **Netlify / Vercel / GitHub Pages**: carica la cartella `negozio`, imposta la
  directory di build come root. Le API non saranno disponibili, ma il catalogo sì.
- Per collegare il backend pubblicato altrove, imposta in `js/config.js`:
  `apiBase: "https://tuo-backend.onrender.com"`.

## Dati

- Catalogo base: `js/products.js` (generato automaticamente da Google Drive).
- **Codici prodotto**: ogni articolo ha un codice `MT-0001`, `MT-0002`, … mostrato
  sulla card (in alto a destra), sulla scheda e dentro il messaggio WhatsApp.
- Rigenerare il catalogo da Drive:
  ```bash
  python3 tools/build_catalog.py <ID_CARTELLA_DRIVE>
  ```
  (categoria = cartella di 1° livello, sottocategoria = sottocartelle annidate unite
  con " – ", prezzo estratto dal nome dell'ultima sottocartella; cartelle "non
  disponibili" e file cestinati vengono esclusi. I prodotti già presenti vengono
  riconosciuti dal file ID Drive e mantengono id e codice MT-xxxx; i nuovi ricevono
  i codici progressivi successivi. Solo libreria standard Python, senza dipendenze)
- Prezzi personalizzati: salvati in `data/prices.json` dall'admin (non toccano il file base).
- Richieste/messaggi (storico): `data/quotes.json`, `data/contacts.json`.

## Modifica prezzi

1. Vai su `/admin.html` → tab **Prezzi**.
2. Cerca l'articolo, inserisci il prezzo (lascia vuoto = "su richiesta").
3. Clicca **Salva prezzi**.
