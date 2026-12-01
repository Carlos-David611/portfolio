"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./OcchiNavbar.module.css";

// quanto può spostarsi la pupilla verso il bordo dell'occhio (1 = fino al bordo)
const CORSA = 0.85;
// a quanti px di distanza dal puntatore la pupilla arriva in fondo alla corsa
const PORTATA = 160;
// quanto in fretta la pupilla raggiunge il punto da guardare a ogni fotogramma
const SCIA = 0.2;
// ogni quanto sbattono le palpebre (ms), ±30% così non sembra un metronomo
const BATTITO_OGNI = 4000;
const BATTITO_DURATA = 140;
// dopo quanti ms senza movimenti gli occhi si fanno assonnati
const SONNO_DOPO = 4000;
const OCCHIOLINO_DURATA = 220;

export default function OcchiNavbar() {
  const [attivo, setAttivo] = useState(false);

  useEffect(() => {
    const meno = window.matchMedia("(prefers-reduced-motion: reduce)");
    const controlla = () => setAttivo(!meno.matches);
    controlla();
    meno.addEventListener("change", controlla);
    return () => meno.removeEventListener("change", controlla);
  }, []);

  return attivo ? <OcchiVivi /> : <Occhi />;
}

function Occhi({ contenitore, occhi, pupille }) {
  return (
    <span ref={contenitore} className={styles.occhi} aria-hidden="true">
      {[0, 1].map((i) => (
        <span
          key={i}
          ref={
            occhi &&
            ((n) => {
              occhi.current[i] = n;
            })
          }
          className={styles.occhio}
          data-palpebra={occhi ? "chiuso" : undefined}
        >
          <span
            ref={
              pupille &&
              ((n) => {
                pupille.current[i] = n;
              })
            }
            className={styles.pupilla}
          />
        </span>
      ))}
    </span>
  );
}

function OcchiVivi() {
  const contenitore = useRef(null);
  const occhi = useRef([]);
  const pupille = useRef([]);

  useEffect(() => {
    const box = contenitore.current;
    const lista = occhi.current.filter(Boolean);
    const punti = pupille.current.filter(Boolean);

    let corsaX = 0;
    let corsaY = 0;
    function misura() {
      const o = lista[0];
      const p = punti[0];
      corsaX = ((o.offsetWidth - p.offsetWidth) / 2) * CORSA;
      corsaY = ((o.offsetHeight - p.offsetHeight) / 2) * CORSA;
    }
    misura();

    // dove guardare: il puntatore, oppure (senza puntatore) dritto davanti
    let tx = null;
    let ty = null;
    let spintaScroll = 0;
    const attuali = lista.map(() => ({ x: 0, y: 0 }));
    let fotogramma = 0;

    function passo() {
      let fermo = true;
      spintaScroll *= 0.88;
      if (Math.abs(spintaScroll) < 0.3) spintaScroll = 0;
      else fermo = false;

      lista.forEach((occhio, i) => {
        let ox = 0;
        let oy = 0;
        if (tx !== null) {
          const r = occhio.getBoundingClientRect();
          const dx = tx - (r.left + r.width / 2);
          const dy = ty - (r.top + r.height / 2) + spintaScroll;
          const d = Math.hypot(dx, dy);
          const k = d > 0 ? Math.min(d / PORTATA, 1) / d : 0;
          ox = dx * k * corsaX;
          oy = dy * k * corsaY;
        } else if (spintaScroll) {
          oy = Math.max(-1, Math.min(1, spintaScroll / 40)) * corsaY;
        }
        if (box.dataset.palpebre === "assonnate") oy = corsaY * 0.6;

        const a = attuali[i];
        a.x += (ox - a.x) * SCIA;
        a.y += (oy - a.y) * SCIA;
        if (Math.abs(ox - a.x) > 0.05 || Math.abs(oy - a.y) > 0.05) fermo = false;
        punti[i].style.transform = `translate(${a.x.toFixed(2)}px, ${a.y.toFixed(2)}px)`;
      });
      fotogramma = fermo ? 0 : requestAnimationFrame(passo);
    }
    const avvia = () => {
      if (!fotogramma) fotogramma = requestAnimationFrame(passo);
    };

    const palpebre = (stato, quali = lista) => {
      for (const o of quali) {
        if (stato) o.dataset.palpebra = stato;
        else delete o.dataset.palpebra;
      }
    };

    // fermo troppo a lungo: gli occhi si fanno assonnati; al primo movimento si svegliano
    let timerSonno = 0;
    function sveglio() {
      clearTimeout(timerSonno);
      if (box.dataset.palpebre === "assonnate") {
        delete box.dataset.palpebre;
        palpebre(null);
      }
      timerSonno = setTimeout(() => {
        box.dataset.palpebre = "assonnate";
        palpebre("assonnato");
        avvia();
      }, SONNO_DOPO);
    }

    function guarda(x, y) {
      tx = x;
      ty = y;
      sveglio();
      avvia();
    }

    const muovi = (e) => e.pointerType !== "touch" && guarda(e.clientX, e.clientY);
    const tocca = (e) => e.touches[0] && guarda(e.touches[0].clientX, e.touches[0].clientY);
    function esci(e) {
      if (e.relatedTarget) return;
      tx = ty = null;
      avvia();
    }

    let ultimoScroll = window.scrollY;
    function scorri() {
      const y = window.scrollY;
      spintaScroll = Math.max(-40, Math.min(40, spintaScroll + (y - ultimoScroll) * 0.6));
      ultimoScroll = y;
      sveglio();
      avvia();
    }

    // passando sopra un link della navbar gli occhi si allargano, incuriositi
    const navbar = box.closest("header");
    function sopra(e) {
      const link = e.target.closest?.("a, button");
      if (link && navbar?.contains(link)) box.dataset.interesse = "";
      else delete box.dataset.interesse;
    }

    // a ogni clic un occhiolino (se non sta già battendo le palpebre)
    let timerOcchiolino = 0;
    function occhiolino() {
      const destro = lista[1];
      if (destro.dataset.palpebra === "chiuso") return;
      clearTimeout(timerOcchiolino);
      destro.dataset.palpebra = "chiuso";
      timerOcchiolino = setTimeout(() => {
        if (box.dataset.palpebre === "assonnate") destro.dataset.palpebra = "assonnato";
        else delete destro.dataset.palpebra;
      }, OCCHIOLINO_DURATA);
    }

    let timerBattito = 0;
    let timerApri = 0;
    function prossimoBattito() {
      const attesa = BATTITO_OGNI * (1 + (Math.random() * 2 - 1) * 0.3);
      timerBattito = setTimeout(() => {
        if (box.dataset.palpebre !== "assonnate") {
          palpebre("chiuso");
          timerApri = setTimeout(() => {
            if (box.dataset.palpebre !== "assonnate") palpebre(null);
          }, BATTITO_DURATA);
        }
        prossimoBattito();
      }, attesa);
    }

    // all'apertura della pagina gli occhi partono chiusi e si svegliano
    const timerSveglia = setTimeout(() => {
      palpebre(null);
      prossimoBattito();
      sveglio();
    }, 450);

    window.addEventListener("pointermove", muovi, { passive: true });
    window.addEventListener("pointerover", sopra, { passive: true });
    window.addEventListener("pointerdown", occhiolino, { passive: true });
    document.addEventListener("pointerout", esci);
    window.addEventListener("touchstart", tocca, { passive: true });
    window.addEventListener("touchmove", tocca, { passive: true });
    window.addEventListener("scroll", scorri, { passive: true });
    window.addEventListener("resize", misura);
    return () => {
      cancelAnimationFrame(fotogramma);
      [timerSonno, timerOcchiolino, timerBattito, timerApri, timerSveglia].forEach(clearTimeout);
      window.removeEventListener("pointermove", muovi);
      window.removeEventListener("pointerover", sopra);
      window.removeEventListener("pointerdown", occhiolino);
      document.removeEventListener("pointerout", esci);
      window.removeEventListener("touchstart", tocca);
      window.removeEventListener("touchmove", tocca);
      window.removeEventListener("scroll", scorri);
      window.removeEventListener("resize", misura);
    };
  }, []);

  return <Occhi contenitore={contenitore} occhi={occhi} pupille={pupille} />;
}
