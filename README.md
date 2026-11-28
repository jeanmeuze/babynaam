# Babynaam … Maes

Een Tinder-achtige app om samen een jongensnaam te kiezen.

- **Swipen**: rechts = ja, links = nee (of de knoppen / pijltjestoetsen). Ongedaan maken kan.
- **Matches**: zeggen jullie allebei ja, dan krijg je een melding. In het matches-venster rangschik je door te slepen; je ziet ook de volgorde van je partner en een gecombineerde top.
- **Toevoegen**: een eigen naam komt bovenaan de stapel van je partner en is meteen een match als die rechts swipet.
- ~3.100 jongensnamen (Vlaams, Nederlands, Frans, Engels, Duits, Scandinavisch, Fins, IJslands, Keltisch, mythologisch, ...). Korte namen (1–2 lettergrepen) eerst.
- Achter de schermen: blokken van 30 namen. Jullie zien allebei dezelfde 30 namen, elk in een andere volgorde, daarna het volgende blok.

## Technisch

- Next.js (App Router) op Vercel
- Postgres (Neon via de Vercel Marketplace). Tabellen en namen worden automatisch aangemaakt bij de eerste aanvraag.
- Lokaal zonder `DATABASE_URL` gebruikt de app een ingebouwde Postgres (PGlite) in `.pglite/`.

### Omgevingsvariabelen

| Naam | Uitleg |
| --- | --- |
| `DATABASE_URL` | Postgres-connectiestring (zet Neon automatisch) |
| `APP_PASSWORD` | Gezinscode om in te loggen |

### Lokaal draaien

```bash
npm install
npm run dev
```

Namenlijst aanpassen: `data/names-*.ts`. Controle: `node scripts/check-names.ts`.
