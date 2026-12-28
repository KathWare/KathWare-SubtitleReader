// KWComment Metadatos del sitio y ayudas de accesibilidad para sus controles.
// KWComment Los lectores de subtítulos viven en kwsr.renderers.js y content/readers/.
// KWComment platformSelectors/selectorCandidates son alias de compatibilidad del registro.

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.platforms) return;

  // KWComment --------------------------------------------------
  // KWComment Hostname normalizado
  // KWComment --------------------------------------------------
  function host() {
    return (location.hostname || "").toLowerCase();
  }

  // KWComment --------------------------------------------------
  // KWComment getPlatform()
  // KWComment --------------------------------------------------
  // KWComment Determina la plataforma a partir del hostname.
  // KWComment 
  // KWComment Nota de diseño:
  // KWComment - Acá solo listamos plataformas de streaming / video.
  // KWComment - No mezclamos “apps”, “noticias”, etc.
  // KWComment --------------------------------------------------
  function getPlatform() {
    const h = host();

    if (h.includes("netflix")) return "netflix";
    if (h.includes("disneyplus") || h === "www.disneyplus.com" || h.includes("disney")) return "disney";
    if (h === "max.com" || h.endsWith(".max.com") || h.includes("play.hbomax.com") || h.includes("hbomax")) return "max";
    if (h.includes("youtube") || h.includes("youtu.be")) return "youtube";
    if (h.includes("primevideo.com")) return "prime";
    if (h.includes("paramountplus")) return "paramount";
    if (h.includes("hulu")) return "hulu";
    if (h.includes("peacocktv")) return "peacock";
    if (h.includes("crunchyroll")) return "crunchyroll";
    if (h.includes("tv.apple.com")) return "appletv";
    if (h.includes("mubi")) return "mubi";
    if (h.includes("pluto.tv")) return "plutotv";
    if (h.includes("tubi.tv")) return "tubi";
    if (h.includes("viki.com")) return "viki";
    if (h.includes("dailymotion")) return "dailymotion";
    if (h.includes("vimeo")) return "vimeo";
    if (h.includes("twitch")) return "twitch";
    if (h.includes("flow.com.ar")) return "flow";
    if (h.includes("vix.com")) return "vix";

    return "generic";
  }

  // KWComment --------------------------------------------------
  // KWComment platformLabel()
  // KWComment --------------------------------------------------
  // KWComment Nombre “humano” para mostrar en UI, logs y toasts.
  // KWComment --------------------------------------------------
  function platformLabel(p) {
    return ({
      netflix: "Netflix",
      disney: "Disney+",
      max: "Max",
      youtube: "YouTube",
      prime: "Prime Video",
      paramount: "Paramount+",
      hulu: "Hulu",
      peacock: "Peacock",
      crunchyroll: "Crunchyroll",
      appletv: "Apple TV",
      mubi: "MUBI",
      plutotv: "Pluto TV",
      tubi: "Tubi",
      viki: "Viki",
      dailymotion: "Dailymotion",
      vimeo: "Vimeo",
      twitch: "Twitch",
      flow: "Flow",
      vix: "ViX",
      generic: "Sitio"
    })[p] || "Sitio";
  }

  // KWComment --------------------------------------------------
  // KWComment platformCapabilities()
  // KWComment --------------------------------------------------
  // KWComment “Interruptores” por plataforma.
  // KWComment 
  // KWComment IMPORTANTE:
  // KWComment - Esto NO ejecuta lógica.
  // KWComment - Solo informa al pipeline qué ayudas conviene activar.
  // KWComment 
  // KWComment Capabilities:
  // KWComment - keepAlive: simular interacción para mostrar controles.
  // KWComment - nonAccessibleFixes: agregar aria-label/roles/tabindex.
      // KWComment --------------------------------------------------
  function platformCapabilities(p) {
    const caps = {
      keepAlive: false,
      nonAccessibleFixes: false
    };

    // KWComment Controles que se esconden al mirar video
    if (["netflix", "max", "disney", "prime", "paramount", "hulu", "peacock"].includes(p)) {
      caps.keepAlive = true;
    }

    // KWComment Plataformas con UI poco accesible
    if (p === "flow" || p === "twitch") {
      caps.keepAlive = true;
      caps.nonAccessibleFixes = true;
    }

    return caps;
  }

  // KWComment --------------------------------------------------
  // KWComment platformSelectors()
  // KWComment --------------------------------------------------
  // KWComment Lista de selectores CSS para lectura VISUAL.
  // KWComment 
  // KWComment Regla de oro:
  // KWComment - Preferir nodos “hoja” (texto real).
  // KWComment - Evitar contenedores gigantes o "*".
  // KWComment - Menos ruido = menos duplicados.
  // KWComment --------------------------------------------------
  // KWComment Compatibilidad para herramientas antiguas: la lista ya no depende del sitio.
  function platformSelectors() {
    return KWSR.renderers?.candidates?.().map(candidate => candidate.selector) || [];
  }
  function selectorCandidates() {
    return KWSR.renderers?.candidates?.() || [];
  }

  // KWComment --------------------------------------------------
  // KWComment EXPORT
  // KWComment --------------------------------------------------
  KWSR.platforms = {
    getPlatform,
    platformLabel,
    platformCapabilities,
    platformSelectors,
    selectorCandidates
  };

})();
