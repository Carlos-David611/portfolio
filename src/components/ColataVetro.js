"use client";

import { useEffect, useRef } from "react";
import styles from "./ColataVetro.module.css";

// la forma è sempre la stessa: le colature nascono da questo seme, non a caso a ogni apertura
const SEME = 611;
// ogni quanti px di barra c'è una colatura
const PASSO = 64;
// quanto si allungano e si accorciano le colature (0.15 = ±15%)
const RESPIRO = 0.15;
// lo spazio sotto la barra in cui possono scendere le colature
const SOTTO = 90;

function casuale(seme) {
  let a = seme;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function preparaColature() {
  const r = casuale(SEME);
  return Array.from({ length: 30 }, () => {
    const lunga = r() < 0.35;
    return {
      x: r(),
      larghezza: 8 + r() * 12,
      lunghezza: lunga ? 26 + r() * 30 : 6 + r() * 12,
      periodo: 5 + r() * 6,
      fase: r() * Math.PI * 2,
    };
  });
}

const n = (v) => v.toFixed(1);

// La barra con il bordo di sotto che si scioglie: una pillola alta h, larga w, il cui lato inferiore
// ondeggia e fa scendere le colature. Restituisce il percorso e i riflessi sulle gocce
function forma(w, h, colature, t, fermo) {
  const R = h / 2;
  // il bordo di sotto si gonfia un poco tra una colatura e l'altra, e torna dritto verso le curve
  const onda = (x) => {
    const bordi = Math.min(1, (x - R) / 60, (w - R - x) / 60);
    return h + Math.max(0, bordi) * (3 + Math.sin(x * 0.045 + 1.3) * 2 + Math.sin(x * 0.1 + 4.1) * 1.3);
  };

  let d = `M${n(R)} 0 L${n(w - R)} 0 A${n(R)} ${n(R)} 0 0 1 ${n(w - R)} ${n(h)} `;
  let luci = "";
  // da destra verso sinistra lungo il bordo di sotto, inserendo le colature dove capitano
  const ordinate = [...colature].sort((a, b) => b.px - a.px);
  let i = 0;
  for (let x = w - R; x > R; x -= 8) {
    while (i < ordinate.length && ordinate[i].px > x - 8) {
      const c = ordinate[i++];
      const lunghezza = c.lunghezza * (1 + (fermo ? 0 : Math.sin((t * Math.PI * 2) / c.periodo + c.fase) * RESPIRO));
      const cw = c.larghezza;
      const f = cw * 0.9;
      const rb = cw * 0.72;
      const yb = onda(c.px);
      const fondo = yb + lunghezza;
      const x0 = c.px;
      d +=
        `L${n(x0 + cw / 2 + f)} ${n(yb)} ` +
        `C${n(x0 + cw / 2)} ${n(yb)} ${n(x0 + cw / 2)} ${n(yb + f * 0.6)} ${n(x0 + cw * 0.42)} ${n(yb + f)} ` +
        `L${n(x0 + cw * 0.34)} ${n(fondo - rb * 0.7)} ` +
        `C${n(x0 + rb * 1.05)} ${n(fondo - rb * 0.2)} ${n(x0 + rb)} ${n(fondo + rb)} ${n(x0)} ${n(fondo + rb)} ` +
        `C${n(x0 - rb)} ${n(fondo + rb)} ${n(x0 - rb * 1.05)} ${n(fondo - rb * 0.2)} ${n(x0 - cw * 0.34)} ${n(fondo - rb * 0.7)} ` +
        `L${n(x0 - cw * 0.42)} ${n(yb + f)} ` +
        `C${n(x0 - cw / 2)} ${n(yb + f * 0.6)} ${n(x0 - cw / 2)} ${n(yb)} ${n(x0 - cw / 2 - f)} ${n(yb)} `;
      // il riflesso lucido sulla goccia, un po' a sinistra
      luci += `M${n(x0 - rb * 0.5)} ${n(fondo - rb * 0.2)} q${n(rb * 0.05)} ${n(rb * 0.7)} ${n(rb * 0.45)} ${n(rb * 0.9)} `;
    }
    d += `L${n(x)} ${n(onda(x))} `;
  }
  d += `L${n(R)} ${n(h)} A${n(R)} ${n(R)} 0 0 1 ${n(R)} 0 Z`;
  return { d, luci };
}

export default function ColataVetro({ classeVetro }) {
  const vetro = useRef(null);
  const contorno = useRef(null);
  const riflessi = useRef(null);
  const svg = useRef(null);

  useEffect(() => {
    const el = vetro.current;
    const barra = el.parentElement;
    const tutte = preparaColature();
    const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let usate = [];
    let fotogramma = 0;
    let ultimo = 0;

    function disegna(ora) {
      if (!w) return;
      const { d, luci } = forma(w, h, usate, ora / 1000, menoMovimento.matches);
      el.style.clipPath = `path("${d}")`;
      contorno.current.setAttribute("d", d);
      riflessi.current.setAttribute("d", luci);
    }

    function misura() {
      w = barra.offsetWidth;
      h = barra.offsetHeight;
      svg.current.setAttribute("viewBox", `0 0 ${w} ${h + SOTTO}`);
      const R = h / 2;
      const quante = Math.max(3, Math.floor((w - R * 2 - 40) / PASSO));
      // a intervalli regolari, ognuna spostata un po' a caso
      usate = tutte.slice(0, quante).map((c, i) => ({
        ...c,
        px: R + 20 + ((i + 0.2 + c.x * 0.6) / quante) * (w - R * 2 - 40),
      }));
      disegna(performance.now());
    }

    // le colature si allungano e si accorciano piano: bastano 24 disegni al secondo
    function ciclo(ora) {
      fotogramma = requestAnimationFrame(ciclo);
      if (ora - ultimo < 42) return;
      ultimo = ora;
      disegna(ora);
    }
    function avvia() {
      cancelAnimationFrame(fotogramma);
      fotogramma = 0;
      // nascosta (telefono) o pagina in un'altra scheda: nessun ridisegno
      if (!menoMovimento.matches && !document.hidden && el.getBoundingClientRect().width) fotogramma = requestAnimationFrame(ciclo);
    }

    const osserva = new ResizeObserver(() => {
      misura();
      avvia();
    });
    osserva.observe(barra);
    document.addEventListener("visibilitychange", avvia);
    menoMovimento.addEventListener("change", avvia);
    return () => {
      cancelAnimationFrame(fotogramma);
      osserva.disconnect();
      document.removeEventListener("visibilitychange", avvia);
      menoMovimento.removeEventListener("change", avvia);
    };
  }, []);

  return (
    <>
      <span ref={vetro} className={`${classeVetro} ${styles.vetro}`} aria-hidden="true" />
      <svg ref={svg} className={styles.contorno} preserveAspectRatio="none" aria-hidden="true">
        <path ref={contorno} className={styles.bordo} />
        <path ref={riflessi} className={styles.riflessi} />
      </svg>
    </>
  );
}
