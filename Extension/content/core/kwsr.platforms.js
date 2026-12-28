// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.platforms.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment QUÉ HACE ESTE MÓDULO
// KWComment -------------------
// KWComment Este archivo NO lee subtítulos ni crea UI.
// KWComment Solo describe el “mapa del mundo” donde corre la extensión.
// KWComment 
// KWComment Concretamente hace 4 cosas:
// KWComment 
// KWComment 1) Detecta en qué plataforma estamos (según hostname).
// KWComment 2) Devuelve un nombre amigable para mostrar al usuario.
// KWComment 3) Define “capacidades” por plataforma (flags).
// KWComment 4) Define selectores CSS para lectura VISUAL.
// KWComment 
// KWComment CONCEPTO CLAVE
// KWComment --------------
// KWComment - TRACK  = leer pistas del <video> (video.textTracks).
// KWComment - VISUAL = leer texto renderizado en pantalla (DOM).
// KWComment 
// KWComment Este módulo NO decide qué usar:
// KWComment solo informa al pipeline.
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Reúne los sitios reconocidos y las reglas para encontrar sus subtítulos.
// KWComment Un selector CSS es una dirección para buscar elementos en la página.
// KWComment Por ejemplo, "#video-player div > p" busca párrafos dentro del player.
// KWComment 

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
  // KWComment - visualDocObserver: observar documentElement (DOM volátil).
  // KWComment - freezeWhenTimeNotMoving: evitar loops cuando el tiempo no avanza.
  // KWComment --------------------------------------------------
  function platformCapabilities(p) {
    const caps = {
      keepAlive: false,
      nonAccessibleFixes: false,
      visualDocObserver: false,
      freezeWhenTimeNotMoving: false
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

    // KWComment DOM extremadamente dinámico
    if (p === "disney" || p === "vix") {
      caps.visualDocObserver = true;
    }

    // KWComment Renderizan captions aun con tiempo “quieto”
    if (p === "netflix" || p === "max") {
      caps.freezeWhenTimeNotMoving = true;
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
  function platformSelectors(p) {

    // KWComment ------------------------------
    // KWComment ViX / Lura - líneas visuales agrupadas
    // KWComment La clase del contenedor es dinámica. El selector sólo localiza las líneas;
    // KWComment kwsr.visual.js reconstruye el grupo por su padre estructural.
    // KWComment ------------------------------
    if (p === "vix") {
      return [
        "#video-player div > p"
      ];
    }

    // KWComment ------------------------------
    // KWComment Flow (THEOplayer)
    // KWComment ------------------------------
    if (p === "flow") {
      return [
        ".theoplayer-texttracks .theoplayer-texttrack-cue",
        ".theoplayer-texttracks .theoplayer-texttrack-line",
        ".theoplayer-texttracks [class*='texttrack'] [class*='cue']",
        ".theoplayer-texttracks [class*='ttml'] [class*='cue']",
        ".theoplayer-texttracks span",
        ".theoplayer-texttracks div span"
      ];
    }

    // KWComment ------------------------------
    // KWComment Max
    // KWComment ------------------------------
    if (p === "max") {
      return [
        "[data-testid='cueBoxRowTextCue']",
        "[data-testid*='cueBoxRowTextCue']",
        "[data-testid*='TextCue']",
        "[class*='cueBox'] [class*='TextCue']",
        "[class*='TextCue'] span",
        "[class*='caption'] span",
        "[class*='subtitle'] span"
      ];
    }

    // KWComment ------------------------------
    // KWComment Netflix
    // KWComment ------------------------------
    if (p === "netflix") {
      return [
        ".player-timedtext-text-container span",
        ".player-timedtext span",
        "span.player-timedtext-text",
        "[data-uia*='subtitle'] span",
        "[data-uia*='captions'] span",
        "[class*='timedtext'] span"
      ];
    }

    // KWComment ------------------------------
    // KWComment Disney+
    // KWComment ------------------------------
    if (p === "disney") {
      return [
        "timed-text-override-region .hive-subtitle-renderer-line",
        ".timed-text-override-region .hive-subtitle-renderer-line",
        ".DxcOverlay .hive-subtitle-renderer-line",
        "DISNEY-WEB-PLAYER .hive-subtitle-renderer-line",
        "timed-text-override-region [class*='subtitle']",
        ".timed-text-override-region [class*='subtitle']",
        ".DxcOverlay [class*='subtitle']",
        "DISNEY-WEB-PLAYER [class*='subtitle']",
        ".hive-subtitle-renderer-line",
        "[class*='hive-subtitle']"
      ];
    }

    // KWComment ------------------------------
    // KWComment YouTube
    // KWComment ------------------------------
    if (p === "youtube") {
      return [
        ".ytp-caption-segment",
        ".captions-text .caption-visual-line .ytp-caption-segment",
        ".captions-text .caption-visual-line"
      ];
    }

    // KWComment ------------------------------
    // KWComment Genérico (último recurso)
    // KWComment ------------------------------
    return [
      ".plyr__captions .plyr__caption",
      ".plyr__captions span",
      "[class*='subtitle'] span",
      "[class*='caption'] span",
      "[class*='cc'] span",
      "[class*='subtitle']",
      "[class*='caption']"
    ];
  }

  // KWComment --------------------------------------------------
  // KWComment EXPORT
  // KWComment --------------------------------------------------
  KWSR.platforms = {
    getPlatform,
    platformLabel,
    platformCapabilities,
    platformSelectors
  };

})();