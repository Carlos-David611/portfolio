# Portfolio di Carlos David

Sito personale in Next.js: progetti, esperienze, certificazioni e contatti, in italiano, inglese, tedesco e spagnolo.

## Comandi

```bash
npm run dev      # sito in sviluppo su http://localhost:3000
npm run build    # controlla le traduzioni e prepara il sito pubblicabile
npm run lingue   # controlla solo le traduzioni
```

## Dove stanno le cose

- `src/data/` — i contenuti: progetti, esperienze, certificazioni, competenze, contatti. I testi da tradurre sono scritti come `{ it, en, de, es }`.
- `src/gestione-lingua/testi/` — i testi dell'interfaccia, un file per lingua.
- `src/app/[lingua]/` — le pagine. L'italiano non ha prefisso nell'indirizzo (`/progetti`), le altre lingue sì (`/en/progetti`).
- `src/components/` — navbar, footer, galleria delle certificazioni (Three.js) e gli altri pezzi del sito.
- `public/` — immagini, anteprime dei certificati e il video della home.
