"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SelettoreLingua from "@/components/SelettoreLingua";
import BottoneTema from "@/components/BottoneTema";
import OcchiNavbar from "@/components/OcchiNavbar";
import Sfondo from "@/components/Sfondo";
import { PAGINE, percorso } from "@/gestione-lingua/config";
import { useLingua } from "@/gestione-lingua/lingua";
import styles from "./Navbar.module.css";

// sotto questa larghezza le voci non ci stanno tutte nella barra: si aprono dal pulsante ☰
const MENU_BURGER = "(max-width: 959px)";
// quante voci stanno a sinistra degli occhi (Home, Progetti, Esperienze)
const DIVISIONE = 3;
const DURATA_LETTERA = 180;
const RITARDO_LETTERA = 5;

const preparaGalleria = () => import("./three-galleria").catch(() => {});

export default function Navbar() {
  const { lingua, t } = useLingua();
  const links = PAGINE.map((pagina) => ({
    href: percorso(lingua, pagina),
    label: t(`menu.${pagina || "home"}`),
  }));

  const [aperto, setAperto] = useState(false);
  const [sfondoPronto, setSfondoPronto] = useState(false);
  const [burger, setBurger] = useState(false);
  const [girando, setGirando] = useState(null);
  const navbar = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const media = window.matchMedia(MENU_BURGER);
    const aggiorna = () => {
      setBurger(media.matches);
      if (!media.matches) setAperto(false);
    };
    aggiorna();
    media.addEventListener("change", aggiorna);
    return () => media.removeEventListener("change", aggiorna);
  }, []);

  // lo sfondo animato del pannello arriva quando il browser è libero
  useEffect(() => {
    if (!window.matchMedia(MENU_BURGER).matches) return;
    const pronto = () => setSfondoPronto(true);
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(pronto, { timeout: 2500 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(pronto, 800);
    return () => clearTimeout(id);
  }, []);

  function apriChiudi() {
    setSfondoPronto(true);
    if (!aperto) preparaGalleria();
    setAperto(!aperto);
  }

  useEffect(() => {
    if (!aperto) return;
    const fuori = (e) => !navbar.current.contains(e.target) && setAperto(false);
    const esc = (e) => e.key === "Escape" && setAperto(false);
    const radice = document.documentElement;
    const blocca = setTimeout(() => {
      if (window.matchMedia(MENU_BURGER).matches) radice.style.overflow = "hidden";
    }, 560);
    document.addEventListener("pointerdown", fuori);
    document.addEventListener("keydown", esc);
    return () => {
      clearTimeout(blocca);
      radice.style.overflow = "";
      document.removeEventListener("pointerdown", fuori);
      document.removeEventListener("keydown", esc);
    };
  }, [aperto]);

  // nel pannello del ☰ le lettere della voce toccata fanno un giro, poi il pannello si chiude
  function vai(evento, href, label) {
    const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!burger || menoMovimento || evento.metaKey || evento.ctrlKey || evento.shiftKey) {
      setAperto(false);
      return;
    }
    evento.preventDefault();
    if (girando) return;
    setGirando(href);
    router.push(href);
    setTimeout(() => {
      setAperto(false);
      setGirando(null);
    }, DURATA_LETTERA + (label.length - 1) * RITARDO_LETTERA);
  }

  const voce = (link, indice) => (
    <Link
      key={link.href}
      href={link.href}
      prefetch
      onPointerEnter={link.href.endsWith("/certificazioni") ? preparaGalleria : undefined}
      onFocus={link.href.endsWith("/certificazioni") ? preparaGalleria : undefined}
      className="vetro-neon vetro-neon-latente"
      style={{ "--posizione": indice }}
      data-gira={girando === link.href || undefined}
      onClick={(evento) => vai(evento, link.href, link.label)}
      aria-label={link.label}
    >
      {[...link.label].map((lettera, i) => (
        <span key={i} className={styles.lettera} style={{ "--i": i }} aria-hidden="true">
          {lettera}
        </span>
      ))}
    </Link>
  );

  return (
    <header ref={navbar} className={styles.navbar}>
      <span className={styles.vetro} aria-hidden="true" />

      {/* col ☰ le voci stanno nel pannello: gli occhi restano nella barra */}
      {burger && (
        <div className={styles.centro}>
          <OcchiNavbar />
        </div>
      )}

      <nav
        id="navbar-menu"
        className={`${styles.links} ${aperto ? styles.aperto : ""}`}
        inert={burger && !aperto}
      >
        {sfondoPronto && (
          <div className={styles.fondoMenu} aria-hidden="true">
            <Sfondo />
          </div>
        )}

        {/* sul computer gli occhi stanno al centro esatto della barra: Home, Progetti ed Esperienze
            a sinistra, Certificazioni e Contatti a destra */}
        <div className={styles.gruppo}>{links.slice(0, DIVISIONE).map(voce)}</div>
        {!burger && (
          <span className={styles.occhiVoci}>
            <OcchiNavbar />
          </span>
        )}
        <div className={`${styles.gruppo} ${styles.gruppoDestro}`}>
          {links.slice(DIVISIONE).map((link, i) => voce(link, i + DIVISIONE))}
        </div>
      </nav>

      <div className={styles.azioni}>
        <BottoneTema />
        <SelettoreLingua />
        <button
          type="button"
          className={styles.burger}
          aria-label={t(aperto ? "menu.chiudi" : "menu.apri")}
          aria-expanded={aperto}
          aria-controls="navbar-menu"
          onClick={apriChiudi}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
