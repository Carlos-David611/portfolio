"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Sfondo from "@/components/Sfondo";
import styles from "./Badge.module.css";

export default function Badge({ nome, cognome, ruolo, luogo, intestazione, colore, foto, descrizioneFoto }) {
  const [respira, setRespira] = useState(false);

  // lo sfondo animato della card arriva quando il browser è libero: non rallenta la prima comparsa
  const [sfondoPronto, setSfondoPronto] = useState(false);
  useEffect(() => {
    const pronto = () => setSfondoPronto(true);
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(pronto, { timeout: 1500 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(pronto, 400);
    return () => clearTimeout(id);
  }, []);

  const iniziali = nome[0] + cognome[0];

  return (
    <div
      className={`${styles.lanyard} ${styles.visibile}`}
      style={{ "--colore-badge": colore }}
    >
      <div
        className={`${styles.pendolo} ${respira ? styles.respira : ""}`}
        onAnimationEnd={(e) => e.target === e.currentTarget && setRespira(true)}
      >
        <div className={styles.laccio}>
          <span>{intestazione}</span>
        </div>
        <div className={styles.fibbia} />
        <div className={styles.laccioCorto} />
        <div className={styles.moschettone} />

        <div className={styles.giro}>
        <div className={styles.card}>
          <div className={styles.alto}>
            <div className={`${styles.fondoCard} sfondo-badge`} aria-hidden="true">
              {sfondoPronto && <Sfondo />}
            </div>
            <div className={styles.testata}>
              <span className={styles.logo}>{iniziali}</span>
              <span className={styles.evento}>{intestazione}</span>
            </div>

            <div className={styles.foto}>
              <Image src={foto} alt={descrizioneFoto} fill sizes="260px" preload />
            </div>

            <p className={styles.nome}>
              {nome}
              <br />
              {cognome}
            </p>
          </div>

          <div className={styles.basso}>
            <p className={styles.ruolo}>{ruolo}</p>
            <p className={styles.luogo}>{luogo}</p>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}