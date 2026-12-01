/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // un'immagine sostituita con lo stesso nome si aggiorna dopo un minuto
    minimumCacheTTL: 60,
  },
  // l'italiano non ha prefisso: /progetti mostra la pagina interna /it/progetti
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/it" },
        { source: "/:pagina(progetti|esperienze|certificazioni|contatti)", destination: "/it/:pagina" },
      ],
    };
  },
  // /it/progetti porta a /progetti: una pagina sola, un indirizzo solo (Google penalizza i doppioni)
  async redirects() {
    return [
      { source: "/it", destination: "/", permanent: true },
      { source: "/it/:pagina*", destination: "/:pagina*", permanent: true },
    ];
  },
  // per provare il sito dal telefono sullo stesso Wi-Fi (solo in sviluppo)
  allowedDevOrigins: ["192.168.*.*"],
};

export default nextConfig;
