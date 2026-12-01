"use client";

import { useLingua } from "@/gestione-lingua/lingua";
import { useEffect, useState } from "react";

export default function BottoneTema() {
  const { t } = useLingua();
  const [tema, setTema] = useState("notte");
  const [nascosto, setNascosto] = useState(false);

  useEffect(() => {
    // quanti pixel di scroll servono per reagire: così i piccoli tremolii del dito non contano
    const SOGLIA = 8;
    let ultimo = window.scrollY;
    let altezzaPagina = document.documentElement.scrollHeight;

    function controllaScroll() {
      const y = window.scrollY;
      const altezza = document.documentElement.scrollHeight;

      // sulle pagine che restano ferme (Esperienze) la navbar non si nasconde
      if (y <= 10 || document.querySelector("[data-pagina-ferma]")) {
        setNascosto(false);
        ultimo = y;
      } else if (altezza !== altezzaPagina) {
        ultimo = y;
      } else if (Math.abs(y - ultimo) > SOGLIA) {
        setNascosto(y > ultimo);
        ultimo = y;
      }

      altezzaPagina = altezza;
    }

    window.addEventListener("scroll", controllaScroll, { passive: true });
    return () => window.removeEventListener("scroll", controllaScroll);
  }, []);

  useEffect(() => {
    let salvato = null;
    try {
      salvato = localStorage.getItem("tema");
    } catch {}

    if (salvato === "giorno") {
      setTema("giorno");
      document.documentElement.dataset.tema = "giorno";
    }
  }, []);

  function cambiaTema() {
    const nuovo = tema === "notte" ? "giorno" : "notte";
    setTema(nuovo);

    const applica = () => {
      document.documentElement.dataset.tema = nuovo;
    };

    const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !menoMovimento) {
      document.startViewTransition(applica);
    } else {
      applica();
    }

    try {
      localStorage.setItem("tema", nuovo);
    } catch {}
  }

  const giorno = tema === "giorno";

  return (
    <button
      type="button"
      className={`tema-bottone ${nascosto ? "tema-nascosto" : ""}`}
      onClick={cambiaTema}
      role="switch"
      aria-checked={giorno}
      aria-label={t(giorno ? "tema.notte" : "tema.giorno")}
    >
      {/* il paesaggio: la luna (a sinistra) o il sole (a destra) illumina il versante rivolto verso di sé */}
      <svg className="tema-paesaggio" viewBox="0 0 62 32" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tema-cielo" x1="0" y1="0" x2="0" y2="1">
            <stop className="cielo-alto" offset="0" />
            <stop className="cielo-basso" offset="1" />
          </linearGradient>
          <radialGradient id="tema-luce-luna" cx="16" cy="16" r="24" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#cfdcff" stopOpacity="0.45" />
            <stop offset="1" stopColor="#cfdcff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tema-luce-sole" cx="46" cy="16" r="26" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff1b8" stopOpacity="0.8" />
            <stop offset="1" stopColor="#fff1b8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="62" height="32" fill="url(#tema-cielo)" />
        <rect className="luce-luna" width="62" height="32" fill="url(#tema-luce-luna)" />
        <rect className="luce-sole" width="62" height="32" fill="url(#tema-luce-sole)" />

        <g className="stelle">
          <circle cx="37" cy="5" r="0.7" />
          <circle cx="44" cy="11" r="0.5" />
          <circle cx="50" cy="6" r="0.8" />
          <circle cx="56" cy="12" r="0.5" />
          <circle cx="58" cy="4" r="0.6" />
        </g>
        <g className="nuvola">
          <ellipse cx="11" cy="9" rx="5" ry="2.2" />
          <ellipse cx="14.5" cy="7.6" rx="3.4" ry="2.4" />
          <ellipse cx="9" cy="8.2" rx="2.6" ry="1.9" />
        </g>

        <path className="monti-lontani" d="M0 32V23l8-5 6 3 9-8 8 7 7-5 9 6 7-3 8 4v10z" />

        {/* tre montagne, ognuna con il versante sinistro e il destro: uno si accende, l'altro resta in ombra */}
        <path className="versante-sx" d="M0 32l11-11 2 11z" />
        <path className="versante-dx" d="M11 21l11 11h-9z" />
        <path className="versante-sx" d="M13 32l18-21 -1 21z" />
        <path className="versante-dx" d="M31 11l18 21H30z" />
        <path className="versante-sx" d="M39 32l11-12 1 12z" />
        <path className="versante-dx" d="M50 20l12 11v1H51z" />
        <path className="neve" d="M27.6 15l3.4-4 3.5 4-1.8-.8-1.6 1.4-1.6-1.4z" />
      </svg>

      <span className="tema-pallino" aria-hidden="true">
        <svg className="icona-luna" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
        <svg
          className="icona-sole"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="4" fill="currentColor" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </span>
    </button>
  );
}