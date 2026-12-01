"use client";

// Le certificazioni come palline di carta: passandoci sopra (o toccandole) si aprono in un foglio.
// Un solo disegno WebGL sopra la fila; forma, pieghe e luce sono calcolate nello shader.

import { useEffect, useRef, useState } from "react";
import { useLingua } from "@/gestione-lingua/lingua";
import styles from "@/app/[lingua]/certificazioni/GalleriaCertificazioni.module.css";

// quanto dura l'apertura (e la chiusura) di un foglio
const DURATA_MS = 1300;
// la pallina rispetto alla sua casella (1 = larga quanto la casella)
const PALLA = 0.86;
// il foglio aperto rispetto alla casella: più grande, si allarga sopra le palline vicine
const FOGLIO = 2.3;
// quanto si vedono le pieghe sul foglio aperto (più è alto, più si vedono)
const MEMORIA_PIEGHE = 0.014;
// la luce quando il mouse non è sulla galleria: dall'alto a sinistra, radente
const LUCE_FERMA = [-0.5, 0.6, 0.8];
// le frecce: da quanti px di distanza la fila comincia a scorrere da sola, e a che velocità (px al secondo)
const RAGGIO_FRECCE = 90;
const VELOCITA_FRECCE = 520;
// lo stacco (px) tra il titolo della pagina e il bordo alto del foglio aperto
const DISTANZA_TITOLO = 28;

const urlImmagine = (src, w = 1080) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;
const liscia = (x) => x * x * (3 - 2 * x);

// le pieghe: la somma di tante creste lungo linee casuali dà le faccette della carta stropicciata
const GLSL_COMUNE = `
uniform float uAcc;
uniform float uSeme;
uniform float uProporzione;
uniform float uRaggio;
varying vec3 vVista;
float caso(float n) { return fract(sin(n * 127.1 + uSeme * 311.7) * 43758.5453); }
float pieghe(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < 11; i++) {
    float f = float(i);
    float a = caso(f) * 6.2832;
    vec2 n = vec2(cos(a), sin(a));
    float o = caso(f + 20.0);
    float w = 0.5 + caso(f + 40.0);
    float verso = caso(f + 60.0) > 0.5 ? 1.0 : -1.0;
    float d = abs(fract(dot(p, n) * 0.6 + o) - 0.5);
    h += verso * w * (0.3 - min(d, 0.3));
  }
  return h;
}
`;

// il foglio (largo 2, alto 2 × proporzione): piatto con le pieghe accennate, oppure avvolto a palla.
// I bordi si chiudono per primi e si aprono per ultimi, come la carta vera
const GLSL_FORMA = `
  vec2 q = position.xy;
  float raggioMax = length(vec2(1.0, uProporzione));
  float r = length(q) / raggioMax;
  float t = clamp(uAcc * 1.4 - (1.0 - r) * 0.4, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 piatto = vec3(q, (pieghe(q * 2.0) + pieghe(q * 4.5 + 2.0) * 0.4) * ${MEMORIA_PIEGHE});
  float ang = atan(q.y, q.x) + uSeme;
  float phi = r * 2.9;
  vec3 dir = vec3(sin(phi) * cos(ang), sin(phi) * sin(ang), cos(phi));
  float rughe = pieghe(q * 2.2 + 1.7) * 0.22 + pieghe(q * 5.0 + 4.2) * 0.09;
  vec3 palla = dir * vec3(0.95, 1.05, 0.95) * uRaggio * (1.0 + rughe);
  transformed = mix(piatto, palla, t);
  transformed.z += pieghe(q * 1.6 + 3.1) * 0.08 * sin(3.1416 * t);
  // aprendosi si stacca verso di te girando appena
  float giro = 0.45 * uAcc;
  transformed.xy = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * transformed.xy;
  transformed.z += sin(3.1416 * uAcc) * 0.3;
`;

// la luce: ogni faccetta confrontata col foglio piatto, così il foglio aperto resta leggibile
const GLSL_LUCE = `
  vec3 nf = normalize(cross(dFdx(vVista), dFdy(vVista)));
  if (nf.z < 0.0) nf = -nf;
  vec3 L = normalize(uLuce);
  float s = (dot(nf, L) + 0.25) / (L.z + 0.25);
  // il retro del foglio è carta bianca, senza stampa
  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.92, 0.91, 0.88);
  diffuseColor.rgb *= clamp(mix(1.0, s, 0.8), 0.42, 1.18);
`;

// l'ombra sotto ogni foglio: un rettangolo arrotondato sfumato (un ovale per la pallina)
const OMBRA_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const OMBRA_FRAGMENT = `
uniform vec2 uMezza;
uniform float uAngolo;
uniform float uSfoca;
uniform float uAlfa;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * (uMezza + 2.0 * uSfoca);
  vec2 b = uMezza - uAngolo;
  float d = length(max(abs(p) - b, 0.0)) - uAngolo;
  gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(-uSfoca, uSfoca, d)) * uAlfa);
}
`;

export default function GalleriaCertificazioni({ certificazioni }) {
  const { t } = useLingua();
  const palco = useRef(null);
  const fila = useRef(null);
  const tela = useRef(null);
  const zone = useRef([]);
  const [senzaWebgl, setSenzaWebgl] = useState(false);
  const [attivo, setAttivo] = useState(null);
  const attivoRef = useRef(null);
  const sveglia = useRef(() => {});
  const ultimoPuntatore = useRef(null);
  const trascinato = useRef(false);
  const [lati, setLati] = useState({ prima: false, dopo: false });
  // il foglio aperto col dito (telefono e tablet): sotto compare "Chiudi", e "indietro" lo richiude
  const [daDito, setDaDito] = useState(false);
  const daTastiera = useRef(false);
  // la riga sotto la fila: il suggerimento, o il pulsante "Chiudi" quando il foglio è aperto col dito
  const fondo = useRef(null);
  const frecciaPrima = useRef(null);
  const frecciaDopo = useRef(null);
  const spinta = useRef(0);
  const ciclaSpinta = useRef(0);

  useEffect(() => {
    attivoRef.current = attivo;
    sveglia.current();
  }, [attivo]);

  useEffect(() => {
    const elFila = fila.current;
    function rotella(evento) {
      if (Math.abs(evento.deltaX) > Math.abs(evento.deltaY)) return;
      const unita = evento.deltaMode === 1 ? 16 : evento.deltaMode === 2 ? 400 : 1;
      const delta = evento.deltaY * unita;
      const fine = elFila.scrollWidth - elFila.clientWidth;
      if ((delta < 0 && elFila.scrollLeft <= 0) || (delta > 0 && elFila.scrollLeft >= fine - 1)) return;
      evento.preventDefault();
      elFila.scrollLeft += delta;
    }

    let inizio = null;
    function giu(evento) {
      ultimoPuntatore.current = evento.pointerType;
      trascinato.current = false;
      if (evento.pointerType !== "mouse" || evento.button !== 0) return;
      inizio = { x: evento.clientX, scroll: elFila.scrollLeft };
    }
    function muovi(evento) {
      if (!inizio) return;
      const dx = evento.clientX - inizio.x;
      if (!trascinato.current && Math.abs(dx) < 6) return;
      if (!trascinato.current) {
        trascinato.current = true;
        elFila.setPointerCapture(evento.pointerId);
        elFila.dataset.trascina = "";
      }
      elFila.scrollLeft = inizio.scroll - dx;
    }
    function su(evento) {
      if (!inizio) return;
      inizio = null;
      delete elFila.dataset.trascina;
      if (elFila.hasPointerCapture(evento.pointerId)) elFila.releasePointerCapture(evento.pointerId);
    }

    function controllaLati() {
      const fine = elFila.scrollWidth - elFila.clientWidth;
      const prima = elFila.scrollLeft > 4;
      const dopo = elFila.scrollLeft < fine - 4;
      setLati((l) => (l.prima === prima && l.dopo === dopo ? l : { prima, dopo }));
    }
    const osservaFila = new ResizeObserver(controllaLati);
    osservaFila.observe(elFila);
    controllaLati();

    elFila.addEventListener("scroll", controllaLati, { passive: true });
    elFila.addEventListener("wheel", rotella, { passive: false });
    elFila.addEventListener("pointerdown", giu);
    elFila.addEventListener("pointermove", muovi);
    elFila.addEventListener("pointerup", su);
    elFila.addEventListener("pointercancel", su);
    return () => {
      osservaFila.disconnect();
      elFila.removeEventListener("scroll", controllaLati);
      elFila.removeEventListener("wheel", rotella);
      elFila.removeEventListener("pointerdown", giu);
      elFila.removeEventListener("pointermove", muovi);
      elFila.removeEventListener("pointerup", su);
      elFila.removeEventListener("pointercancel", su);
    };
  }, [senzaWebgl]);

  useEffect(() => {
    let annullato = false;
    let pulizia = () => {};

    // la scena 3D si prepara quando il browser è libero: prima compare la pagina nuova, poi la carta
    const quandoLibero = (fn) =>
      window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 700 }) : setTimeout(fn, 120);
    const attesa = { id: 0 };
    attesa.id = quandoLibero(() =>
      import("./three-galleria")
        .then((THREE) => {
          if (annullato) return;
          try {
            pulizia = avvia(THREE);
          } catch (errore) {
            console.error("Galleria 3D non disponibile:", errore);
            setSenzaWebgl(true);
          }
        })
        .catch(() => !annullato && setSenzaWebgl(true)),
    );

    function avvia(THREE) {
      const elPalco = palco.current;
      const elFila = fila.current;
      const elTela = tela.current;
      const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
      // telefono e tablet: lo stesso spazio vale sempre, così aprendo e chiudendo il foglio non salta
      const dito = window.matchMedia("(hover: none), (pointer: coarse)");
      // il titolo della pagina (sta prima della galleria): il foglio aperto non deve coprirlo
      const titolo = elPalco.parentElement?.querySelector("h1");

      const renderer = new THREE.WebGLRenderer({
        canvas: elTela,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

      const scena = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -4000, 4000);

      const luce = { value: [...LUCE_FERMA] };
      const luceObiettivo = [...LUCE_FERMA];
      const caricatore = new THREE.ImageBitmapLoader();
      caricatore.setOptions({ imageOrientation: "flipY" });
      const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const geometriaOmbra = new THREE.PlaneGeometry(1, 1);
      const fogli = [];
      // i certificati hanno quasi tutti la stessa proporzione: una geometria sola, condivisa
      const geometrie = new Map();

      const casella = zone.current[0]?.offsetWidth || 260;
      const pixelFoglio = Math.min(elPalco.clientWidth, casella * FOGLIO) * renderer.getPixelRatio();
      const larghezzaImmagine = pixelFoglio > 900 ? 1080 : pixelFoglio > 640 ? 828 : 640;

      certificazioni.forEach((cert, indice) => {
        caricatore.load(urlImmagine(cert.anteprima, larghezzaImmagine), (immagine) => {
          if (annullato) {
            immagine.close?.();
            return;
          }
          const texture = new THREE.Texture(immagine);
          texture.needsUpdate = true;
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = maxAniso;
          const proporzione = immagine.height / immagine.width || 0.7;

          const chiave = proporzione.toFixed(2);
          if (!geometrie.has(chiave)) {
            geometrie.set(chiave, new THREE.PlaneGeometry(2, 2 * proporzione, 120, Math.round(120 * proporzione)));
          }
          const geometria = geometrie.get(chiave);
          const materiale = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
          const acc = { value: 1 };
          const raggio = { value: 0.4 };
          materiale.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, {
              uAcc: acc,
              uRaggio: raggio,
              uLuce: luce,
              uSeme: { value: 0.5 },
              uProporzione: { value: proporzione },
            });
            shader.vertexShader =
              GLSL_COMUNE +
              shader.vertexShader
                .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + GLSL_FORMA)
                .replace("#include <project_vertex>", "#include <project_vertex>\n  vVista = mvPosition.xyz;");
            shader.fragmentShader =
              "uniform vec3 uLuce;\nvarying vec3 vVista;\n" +
              shader.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n" + GLSL_LUCE);
          };
          const mesh = new THREE.Mesh(geometria, materiale);

          const ombra = {
            uMezza: { value: [1, 1] },
            uAngolo: { value: 1 },
            uSfoca: { value: 20 },
            uAlfa: { value: 0.5 },
          };
          const materialeOmbra = new THREE.ShaderMaterial({
            uniforms: ombra,
            vertexShader: OMBRA_VERTEX,
            fragmentShader: OMBRA_FRAGMENT,
            transparent: true,
            depthWrite: false,
          });
          const meshOmbra = new THREE.Mesh(geometriaOmbra, materialeOmbra);
          meshOmbra.renderOrder = -1;

          scena.add(meshOmbra, mesh);
          fogli.push({
            indice,
            mesh,
            meshOmbra,
            ombra,
            geometria,
            materiale,
            materialeOmbra,
            texture,
            acc,
            raggio,
            proporzione,
            p: 1,
          });
          sporco = true;
          avviaCiclo();
        });
      });

      let larghezza = 1;
      let altezza = 1;
      function metti(foglio) {
        const zona = zone.current[foglio.indice];
        if (!zona) return;
        // le misure sono quelle della tela, che sborda sopra e sotto la galleria
        const rP = elTela.getBoundingClientRect();
        const rZ = zona.getBoundingClientRect();
        const cx = rZ.left + rZ.width / 2 - rP.left;
        const cy = rZ.top + rZ.height / 2 - rP.top;
        const k = foglio.acc.value;

        // il foglio aperto sta tra il titolo della pagina e (col dito) il pulsante "Chiudi"
        let alto = 20;
        if (titolo) alto = Math.max(alto, titolo.getBoundingClientRect().bottom - rP.top + DISTANZA_TITOLO);
        let basso = altezza - 20;
        const elFondo = fondo.current;
        if (elFondo && dito.matches) {
          // offsetTop ignora l'animazione con cui compare il pulsante (44px, centrato sulla riga)
          const sopraPulsante = elFondo.offsetTop + elFondo.offsetHeight / 2 - 22 - elTela.offsetTop;
          basso = Math.min(basso, sopraPulsante - 16);
        }
        const s = Math.max(
          1,
          Math.min(larghezza * 0.45, (rZ.width * FOGLIO) / 2, (basso - alto) / 2 / foglio.proporzione),
        );
        foglio.raggio.value = (PALLA * rZ.width) / 2 / 1.12 / s;
        const margine = Math.max(12, larghezza * 0.05);
        const xAperto = Math.min(Math.max(cx, s + margine), larghezza - s - margine);
        const mezzoFoglio = s * foglio.proporzione;
        const yAperto = Math.min(Math.max(altezza / 2, alto + mezzoFoglio), basso - mezzoFoglio);
        const x = xAperto + (cx - xAperto) * k;
        const y = yAperto + (cy - yAperto) * k;
        foglio.mesh.visible = foglio.meshOmbra.visible = x > -s * 1.2 && x < larghezza + s * 1.2;
        foglio.mesh.position.set(x, -y, (1 - k) * 1500);
        foglio.mesh.scale.setScalar(s);

        const r = foglio.raggio.value * s;
        const ko = Math.min(1, k * 1.6);
        const mezzaX = r * 0.86 + (s - r * 0.86) * (1 - ko);
        const mezzaY = r * 1.12 + (s * foglio.proporzione - r * 1.12) * (1 - ko);
        const sfoca = 22 - 8 * (1 - ko);
        foglio.ombra.uMezza.value = [mezzaX, mezzaY];
        foglio.ombra.uAngolo.value = Math.min(mezzaX, mezzaY) * ko + 4 * (1 - ko);
        foglio.ombra.uSfoca.value = sfoca;
        foglio.ombra.uAlfa.value = 0.55 - 0.15 * (1 - ko);
        foglio.meshOmbra.scale.set(2 * (mezzaX + 2 * sfoca), 2 * (mezzaY + 2 * sfoca), 1);
        foglio.meshOmbra.position.set(x + r * 0.18 + 6, -y - r * 0.28 - 8, (1 - k) * 1500 - r * 1.4 - 2);
      }

      function ridimensiona() {
        larghezza = elTela.clientWidth || 1;
        altezza = elTela.clientHeight || 1;
        renderer.setSize(larghezza, altezza, false);
        camera.left = 0;
        camera.right = larghezza;
        camera.top = 0;
        camera.bottom = -altezza;
        camera.updateProjectionMatrix();
        sporco = true;
        avviaCiclo();
      }

      let sporco = true;
      let fotogramma = 0;
      let tempoPrecedente = 0;
      let visibile = true;

      function ciclo(ora) {
        fotogramma = 0;
        if (!visibile || document.hidden) return;
        const dt = Math.min((ora - (tempoPrecedente || ora)) / 1000, 0.05) || 1 / 60;
        tempoPrecedente = ora;
        let anima = false;

        for (const f of fogli) {
          const obiettivo = attivoRef.current === f.indice ? 0 : 1;
          if (f.p !== obiettivo) {
            const passo = menoMovimento.matches ? 1 : (dt * 1000) / DURATA_MS;
            f.p = obiettivo > f.p ? Math.min(obiettivo, f.p + passo) : Math.max(obiettivo, f.p - passo);
            f.acc.value = liscia(f.p);
            anima = true;
          }
        }

        let distanza = 0;
        for (let i = 0; i < 3; i++) {
          luce.value[i] += (luceObiettivo[i] - luce.value[i]) * Math.min(1, dt * 8);
          distanza += Math.abs(luceObiettivo[i] - luce.value[i]);
        }
        if (distanza > 0.002) anima = true;

        if (anima || sporco) {
          for (const f of fogli) metti(f);
          renderer.render(scena, camera);
          sporco = false;
        }
        if (anima) fotogramma = requestAnimationFrame(ciclo);
        else tempoPrecedente = 0;
      }

      function avviaCiclo() {
        if (!fotogramma && visibile && !document.hidden) fotogramma = requestAnimationFrame(ciclo);
      }
      sveglia.current = () => {
        sporco = true;
        avviaCiclo();
      };

      const osservaGrandezza = new ResizeObserver(ridimensiona);
      osservaGrandezza.observe(elTela);
      ridimensiona();

      const osservaVista = new IntersectionObserver(([voce]) => {
        visibile = voce.isIntersecting;
        if (visibile) sveglia.current();
      });
      osservaVista.observe(elPalco);
      const cambioScheda = () => !document.hidden && sveglia.current();
      document.addEventListener("visibilitychange", cambioScheda);
      const scorre = () => sveglia.current();
      elFila.addEventListener("scroll", scorre, { passive: true });

      function muoviLuce(evento) {
        if (evento.pointerType !== "mouse") return;
        const r = elPalco.getBoundingClientRect();
        const x = ((evento.clientX - r.left) / r.width) * 2 - 1;
        const y = -(((evento.clientY - r.top) / r.height) * 2 - 1);
        luceObiettivo.splice(0, 3, x * 1.1, y * 1.1, 0.7);
        avviaCiclo();
      }
      function luceFerma() {
        luceObiettivo.splice(0, 3, ...LUCE_FERMA);
        avviaCiclo();
      }
      elPalco.addEventListener("pointermove", muoviLuce);
      elPalco.addEventListener("pointerleave", luceFerma);

      return () => {
        cancelAnimationFrame(fotogramma);
        sveglia.current = () => {};
        osservaGrandezza.disconnect();
        osservaVista.disconnect();
        document.removeEventListener("visibilitychange", cambioScheda);
        elFila.removeEventListener("scroll", scorre);
        elPalco.removeEventListener("pointermove", muoviLuce);
        elPalco.removeEventListener("pointerleave", luceFerma);
        geometriaOmbra.dispose();
        geometrie.forEach((g) => g.dispose());
        for (const f of fogli) {
          f.materiale.dispose();
          f.materialeOmbra.dispose();
          f.texture.dispose();
          f.texture.image?.close?.();
        }
        renderer.dispose();
      };
    }

    return () => {
      annullato = true;
      (window.cancelIdleCallback ?? clearTimeout)(attesa.id);
      pulizia();
    };
  }, [certificazioni]);

  function apriFoglioDito(indice) {
    // il primo foglio aperto aggiunge una voce alla cronologia; cambiando foglio la si aggiorna soltanto
    const stato = { ...history.state, foglioDito: indice };
    if (history.state?.foglioDito != null) history.replaceState(stato, "");
    else history.pushState(stato, "");
    setDaDito(true);
    setAttivo(indice);
  }

  function chiudiFoglioDito() {
    if (history.state?.foglioDito != null) history.back();
    else {
      setDaDito(false);
      setAttivo(null);
    }
  }

  useEffect(() => {
    if (!daDito) return;
    const indietro = () => {
      if (history.state?.foglioDito != null) return;
      setDaDito(false);
      setAttivo(null);
    };
    window.addEventListener("popstate", indietro);
    return () => window.removeEventListener("popstate", indietro);
  }, [daDito]);

  // col dito un tocco apre il foglio, un secondo tocco lo richiude (col mouse si apre passandoci sopra)
  function clic(indice) {
    if (trascinato.current) return;
    const dito = ultimoPuntatore.current && ultimoPuntatore.current !== "mouse";
    ultimoPuntatore.current = null;
    if (!dito || senzaWebgl) return;
    if (attivo === indice && daDito) chiudiFoglioDito();
    else apriFoglioDito(indice);
  }

  // col dito, un tocco fuori dai fogli e dai pulsanti richiude il foglio aperto
  function toccoFuori(evento) {
    if (daDito && attivo !== null && !evento.target.closest("button")) chiudiFoglioDito();
  }

  function tasto(evento, indice) {
    const verso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[evento.key];
    if (!verso) return;
    evento.preventDefault();
    const prossimo = fila.current.querySelectorAll("button")[indice + verso];
    prossimo?.focus({ preventScroll: true });
    prossimo?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function scorriDaSola() {
    let precedente = 0;
    const passo = (ora) => {
      const elFila = fila.current;
      const dt = precedente ? Math.min((ora - precedente) / 1000, 0.05) : 0;
      precedente = ora;
      const fine = elFila.scrollWidth - elFila.clientWidth;
      const arrivata =
        (spinta.current < 0 && elFila.scrollLeft <= 0) || (spinta.current > 0 && elFila.scrollLeft >= fine - 1);
      if (!spinta.current || arrivata) {
        ciclaSpinta.current = 0;
        delete elFila.dataset.scorre;
        return;
      }
      elFila.dataset.scorre = "";
      elFila.scrollLeft += spinta.current * VELOCITA_FRECCE * dt;
      ciclaSpinta.current = requestAnimationFrame(passo);
    };
    if (!ciclaSpinta.current) ciclaSpinta.current = requestAnimationFrame(passo);
  }

  function vicinoAlleFrecce(evento) {
    if (evento.pointerType !== "mouse") return;
    let nuova = 0;
    for (const [el, verso] of [
      [frecciaPrima.current, -1],
      [frecciaDopo.current, 1],
    ]) {
      if (!el || !("vista" in el.dataset)) continue;
      const r = el.getBoundingClientRect();
      const dx = Math.max(r.left - evento.clientX, 0, evento.clientX - r.right);
      const dy = Math.max(r.top - evento.clientY, 0, evento.clientY - r.bottom);
      const vicino = Math.max(0, 1 - Math.hypot(dx, dy) / RAGGIO_FRECCE);
      if (vicino > 0) nuova = verso * (0.3 + 0.7 * vicino);
    }
    spinta.current = nuova;
    if (nuova) {
      setAttivo((a) => (a === null ? a : null));
      scorriDaSola();
    }
  }

  function lontanoDalleFrecce() {
    spinta.current = 0;
  }

  useEffect(() => () => cancelAnimationFrame(ciclaSpinta.current), []);

  function sposta(verso) {
    const elFila = fila.current;
    const casella = elFila.querySelector("li")?.offsetWidth || 240;
    const passo = Math.min(casella * 2, elFila.clientWidth * 0.8);
    const comportamento = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    elFila.scrollBy({ left: verso * passo, behavior: comportamento });
  }

  return (
    <>
      <section
        ref={palco}
        className={styles.palco}
        onPointerMove={vicinoAlleFrecce}
        onClick={toccoFuori}
        onPointerLeave={lontanoDalleFrecce}
        data-senza-webgl={senzaWebgl ? "" : undefined}
        aria-roledescription={t("galleria.ruolo")}
        aria-label={t("galleria.istruzioni")}
      >
        {!senzaWebgl && <canvas ref={tela} className={styles.tela} aria-hidden="true" />}

        {/* la fila e le frecce insieme: le frecce restano all'altezza delle palline */}
        <div className={styles.binario}>
          <ul
            ref={fila}
            className={styles.fila}
            style={{ "--quante": certificazioni.length }}
            onPointerLeave={(e) => e.pointerType === "mouse" && !daDito && setAttivo(null)}
          >
            {certificazioni.map((c, i) => (
              <li key={c.anteprima} className={styles.casella} data-attivo={attivo === i ? "" : undefined}>
                <button
                  type="button"
                  className={styles.voce}
                  onPointerEnter={(e) => e.pointerType === "mouse" && !spinta.current && !daDito && setAttivo(i)}
                  onFocus={(e) => {
                    // solo il focus da tastiera apre il foglio: sul telefono il tocco dà il focus prima del clic
                    if (!e.currentTarget.matches(":focus-visible")) return;
                    daTastiera.current = true;
                    setAttivo(i);
                  }}
                  onBlur={() => {
                    if (!daTastiera.current) return;
                    daTastiera.current = false;
                    setAttivo((a) => (a === i ? null : a));
                  }}
                  onClick={() => clic(i)}
                  onKeyDown={(e) => tasto(e, i)}
                  aria-label={t("galleria.posizione", { n: i + 1, tot: certificazioni.length, nome: c.nome, ente: c.ente })}
                >
                  <span
                    ref={(nodo) => {
                      zone.current[i] = nodo;
                    }}
                    className={styles.zona}
                  >
                    {senzaWebgl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={urlImmagine(c.anteprima, 640)} alt="" loading="lazy" />
                    )}
                  </span>
                  <span className={styles.didascalia} aria-hidden="true">
                    <strong>{c.nome}</strong>
                    {c.ente}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <button
            ref={frecciaPrima}
            type="button"
            className={`${styles.freccia} ${styles.frecciaPrima} vetro-neon`}
            data-vista={lati.prima && !(daDito && attivo !== null) ? "" : undefined}
            onClick={() => sposta(-1)}
            aria-label={t("galleria.precedenti")}
            tabIndex={-1}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            ref={frecciaDopo}
            type="button"
            className={`${styles.freccia} ${styles.frecciaDopo} vetro-neon`}
            data-vista={lati.dopo && !(daDito && attivo !== null) ? "" : undefined}
            onClick={() => sposta(1)}
            aria-label={t("galleria.successive")}
            tabIndex={-1}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {daDito && attivo !== null ? (
          <div ref={fondo} className={styles.azioni}>
            <button type="button" className={`${styles.azione} vetro-neon`} onClick={chiudiFoglioDito}>
              {t("galleria.chiudi")}
            </button>
          </div>
        ) : (
          <p ref={fondo} className={styles.suggerimento} aria-hidden="true">
            {t("galleria.suggerimento")}
          </p>
        )}
      </section>

      <ul className={styles.srOnly}>
        {certificazioni.map((c) => (
          <li key={c.anteprima}>
            {c.nome}, {c.ente}: {c.descrizione}
          </li>
        ))}
      </ul>

    </>
  );
}
