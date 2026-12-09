"use client";

import { useEffect } from "react";
import { SITO } from "@/gestione-lingua/config";

// da quanti px di distanza il neon comincia ad accendersi
const RAGGIO = 140;

export default function VetroNeon() {
  useEffect(() => {
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
    const cta = document.getElementsByClassName("vetro-neon");
    let px = -1e4, py = -1e4, fotogramma = 0;

    function aggiorna() {
      fotogramma = 0;
      for (const el of cta) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < -RAGGIO || r.top > innerHeight + RAGGIO) {
          if ("neon" in el.dataset) {
            el.style.setProperty("--vicino", "0");
            delete el.dataset.neon;
          }
          continue;
        }
        const dx = Math.max(r.left - px, 0, px - r.right);
        const dy = Math.max(r.top - py, 0, py - r.bottom);
        const d = Math.hypot(dx, dy);
        const lineare = Math.max(0, 1 - d / RAGGIO);
        const vicino = lineare * lineare;
        if (vicino === 0 && !("neon" in el.dataset)) continue;

        const mx = Math.min(Math.max(((px - r.left) / r.width) * 100, -20), 120);
        const my = Math.min(Math.max(((py - r.top) / r.height) * 100, -20), 120);
        el.style.setProperty("--vicino", vicino.toFixed(3));
        el.style.setProperty("--mx", `${mx.toFixed(1)}%`);
        el.style.setProperty("--my", `${my.toFixed(1)}%`);
        if (vicino > 0) el.dataset.neon = "";
        else delete el.dataset.neon;
      }
    }
    const pianifica = () => {
      if (!fotogramma) fotogramma = requestAnimationFrame(aggiorna);
    };

    function muovi(e) {
      if (e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
      pianifica();
    }
    function esci(e) {
      if (!e.relatedTarget) {
        px = py = -1e4;
        pianifica();
      }
    }

    function collega() {
      scollega();
      if (!mouse.matches) return;
      window.addEventListener("pointermove", muovi, { passive: true });
      window.addEventListener("scroll", pianifica, { passive: true });
      document.addEventListener("pointerout", esci);
    }
    function scollega() {
      cancelAnimationFrame(fotogramma);
      fotogramma = 0;
      window.removeEventListener("pointermove", muovi);
      window.removeEventListener("scroll", pianifica);
      document.removeEventListener("pointerout", esci);
      // passando dal mouse al dito (es. portatile che diventa tablet) nessuna CTA deve restare accesa
      for (const el of cta) {
        if ("neon" in el.dataset) {
          el.style.setProperty("--vicino", "0");
          delete el.dataset.neon;
        }
      }
    }

    const dito = window.matchMedia("(hover: none)");
    const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    // quanto resta sollevata prima di aprire la pagina: abbastanza per vederla, non per aspettare
    const SOLLEVA = 180;
    // un timer per ogni CTA: toccandone due di fila, anche la prima torna giù
    const timerSolleva = new Map();

    function tocco(e) {
      if (!dito.matches || e.defaultPrevented || e.button !== 0) return;
      const link = e.target.closest("a[href]");
      const el =
        e.target.closest(".vetro-neon:not(.vetro-neon-latente)") ??
        link?.querySelector(".vetro-neon:not(.vetro-neon-latente)");
      if (!el) return;

      el.dataset.sollevata = "";
      clearTimeout(timerSolleva.get(el));
      timerSolleva.set(
        el,
        setTimeout(() => {
          delete el.dataset.sollevata;
          timerSolleva.delete(el);
        }, SOLLEVA + 300),
      );

      // i pulsanti (es. le frecce delle Esperienze) fanno subito la loro azione: si sollevano e basta.
      // I link aspettano un attimo, così il sollevamento si vede prima di cambiare pagina
      // I link in una nuova scheda no: Safari su iPhone blocca le schede aperte dopo un'attesa,
      // lì la CTA si solleva mentre premi (:active) e la scheda si apre subito
      // Anche email e link verso altri siti partono subito: un clic rifatto dopo l'attesa non viene più
      // dal dito, e il browser chiederebbe conferma prima di aprire Mail, LinkedIn o GitHub
      if (!link || menoMovimento.matches || link.target === "_blank" || !internoAlSito(link)) return;
      if ("rimandato" in link.dataset) {
        delete link.dataset.rimandato;
        return;
      }
      e.preventDefault();
      // toccando un altro link mentre si aspetta, vale solo l'ultimo
      clearTimeout(timerApri);
      timerApri = setTimeout(() => {
        timerApri = 0;
        link.dataset.rimandato = "";
        link.click();
      }, SOLLEVA);
    }
    let timerApri = 0;
    // anche un link scritto con l'indirizzo completo del sito conta come interno (es. dalle anteprime)
    const sitoPubblicato = new URL(SITO).hostname;
    function internoAlSito(link) {
      const indirizzo = new URL(link.href, location.href);
      if (indirizzo.protocol !== "http:" && indirizzo.protocol !== "https:") return false;
      return indirizzo.hostname === location.hostname || indirizzo.hostname === sitoPubblicato;
    }
    document.addEventListener("click", tocco, true);

    collega();
    mouse.addEventListener("change", collega);
    return () => {
      mouse.removeEventListener("change", collega);
      document.removeEventListener("click", tocco, true);
      clearTimeout(timerApri);
      // nessuna CTA deve restare sollevata se il componente viene tolto a metà tocco
      for (const [el, timer] of timerSolleva) {
        clearTimeout(timer);
        delete el.dataset.sollevata;
      }
      scollega();
    };
  }, []);

  return null;
}
