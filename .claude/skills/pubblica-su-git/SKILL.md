---
name: pubblica-su-git
description: Pubblica le modifiche del portfolio su GitHub (branch main), da cui Vercel aggiorna il sito. Usala ogni volta che il proprietario scrive "pubblica su git", "pubblica", "carica su github", "metti online", "fai il push" o simili, anche se non nomina git, e anche subito dopo una correzione appena fatta.
---

# Pubblica su git

Il proprietario del sito non è uno sviluppatore: quando dice "pubblica su git" vuole che le modifiche finiscano online senza sorprese. Il repository è questa cartella (`portfolio/`), il remoto è `origin`, il branch è `main`, e Vercel pubblica da solo ogni push su `main`.

## 1. Guarda cosa è cambiato

Lancia `git status --short` e `git diff --stat`. Se non c'è niente da pubblicare, dillo in una riga e fermati.

## 2. Cerca modifiche fatte per sbaglio

Confronta i file modificati con quello che è stato fatto in questa conversazione. Leggi il diff (`git diff <file>`) di ogni file che **non** hai toccato tu.

Capita spesso che il proprietario, guardando un file, cancelli per sbaglio un commento o una riga. In quel caso:
- non pubblicarlo in silenzio e non ripristinarlo di tua iniziativa;
- chiedi con una domanda sola, che dica il file e cosa è stato tolto, offrendo: "Rimetti com'era" oppure "Pubblica così".

Non vanno chiesti:
- `AGENTS.md`, che `next dev` riscrive da solo;
- `src/gestione-lingua/stato.json`, che il controllo traduzioni aggiorna da solo.

Pubblicali insieme al resto.

## 3. Verifica che il sito compili

Se è cambiato qualcosa in `src/`, `scripts/` o `next.config.mjs` e dopo l'ultima modifica non è stato ancora fatto un `npm run build` riuscito, lancialo ora, con un timeout di 5 minuti.

Se fallisce, **non pubblicare**:
- spiega l'errore in italiano semplice;
- se è un errore di traduzioni (`scripts/lingue.mjs`), di' quale testo manca o è da aggiornare;
- proponi di correggerlo.

Il build può aggiornare `stato.json`: rilancia `git status` e includilo.

## 4. Commit

- Aggiungi i file per nome (`git add <file> ...`), non con `-A`: così non entrano file non voluti. Metti tra virgolette i percorsi con le parentesi quadre, come `"src/app/[lingua]/..."`.
- Il messaggio:
  - è in italiano;
  - è una riga sola che dica cosa cambia per chi visita il sito, non nel codice;
  - per esempio: "Email, LinkedIn e GitHub si aprono subito al tocco, senza la conferma del browser".
- In fondo al messaggio, dopo una riga vuota, aggiungi la riga di attribuzione richiesta dalle istruzioni di sistema, se presente.
- In PowerShell, passa il messaggio con una here-string `@'...'@`, con `'@` a inizio riga.
- Niente virgolette doppie `"` nel messaggio: Windows PowerShell 5.1 le toglie e spezza il messaggio in pezzi, che git prende per nomi di file e il commit fallisce. Usa le virgolette basse « » oppure nessuna.

## 5. Push

`git push origin main`, solo se il commit è riuscito.

- Non usare mai `--force`, `-f` o `git reset --hard`.
- Se il push viene rifiutato perché GitHub ha commit nuovi:
  - lancia `git pull --rebase origin main`, poi riprova;
  - se ci sono conflitti, fermati e spiega.

## 6. Rispondi

Rispondi in italiano, in due o tre righe:
- cosa è stato pubblicato;
- l'hash corto del commit;
- che Vercel aggiorna il sito in un paio di minuti.

Gli avvisi "LF will be replaced by CRLF" sono normali su Windows: non citarli.
