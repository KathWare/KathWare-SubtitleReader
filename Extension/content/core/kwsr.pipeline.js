// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.pipeline.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment QUÉ ES ESTE ARCHIVO
// KWComment -------------------
// KWComment Este módulo es el “director de orquesta” del sistema.
// KWComment En vez de hacer cosas por sí solo, decide:
// KWComment 
// KWComment - cuándo la extensión está ON u OFF
// KWComment - si usamos subtítulos TRACK o VISUAL
// KWComment - qué timers están activos
// KWComment - cuándo reiniciar motores
// KWComment - cómo evitar lecturas duplicadas
// KWComment 
// KWComment Pensalo como un coordinador, no como un motor.
// KWComment 
// KWComment OBJETIVO CLAVE
// KWComment --------------
// KWComment - Evitar duplicados de lectura
// KWComment - Evitar timers corriendo de más
// KWComment - Reaccionar bien a cambios reales de video
// KWComment 
// KWComment CONCEPTO IMPORTANTE
// KWComment -------------------
// KWComment "Pipeline" = flujo de ejecución.
// KWComment No es un loop infinito descontrolado,
// KWComment sino una secuencia de decisiones bien delimitadas.
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Coordina encendido, video y forma de obtener los subtítulos.
// KWComment TRACK usa pistas del video; VISUAL usa texto dibujado en la página.
// KWComment Buscá pickEffectiveSource para la elección y restartPipeline para el reinicio.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.pipeline) return;

  const S = KWSR.state;
  const CFG = KWSR.CFG || {};
  let configReady = false;
  const readyQueue = [];
  function whenReady(action) {
    if (configReady) action();
    else readyQueue.push(action);
  }
  const sources = ["auto", "track", "visual", "ocr", "ai"];
  const sourceLabels = { auto: "automático", track: "pista del video", visual: "texto del reproductor", ocr: "OCR local", ai: "inteligencia artificial" };
  function describeState() {
    const output = { lector: "lector de pantalla", sintetizador: "sintetizador del sistema", off: "desactivada" }[S.modoNarradorGlobal] || "desactivada";
    const source = sourceLabels[S.fuenteSubGlobal] || sourceLabels.auto;
    const active = S.extensionActiva ? "activada" : "desactivada";
    return `SubtitleReader ${active}. Lectura de subtítulos: ${output}. Fuente seleccionada: ${source}.` +
      (!S.extensionActiva && S.modoNarradorGlobal !== "off" ? " No se leen subtítulos mientras la extensión esté desactivada." : "");
  }
  function announceState() {
    KWSR.toast?.notify?.(describeState(), { durationMs: 6500 });
  }
  function setSource(source) {
    if (!sources.includes(source)) return;
    S.fuenteSubGlobal = source;
    KWSR.api?.storage?.local?.set?.({ fuenteSub: source });
    if (S.extensionActiva) restartPipeline();
    const select = document.getElementById("kwsr-source");
    if (select) select.value = source;
    KWSR.overlay?.updateOverlayStatus?.();
    announceState();
  }
  function cycleSource() {
    whenReady(() => setSource(sources[(sources.indexOf(S.fuenteSubGlobal) + 1) % sources.length]));
  }

  // KWComment --------------------------------------------------
  // KWComment Helpers de plataforma
  // KWComment --------------------------------------------------
  const getPlatform = () =>
    KWSR.platforms?.getPlatform?.() || "generic";

  const platformLabel = (p) =>
    KWSR.platforms?.platformLabel?.(p) || "Sitio";

  const getCaps = (p) =>
    KWSR.platforms?.platformCapabilities?.(p) || {};

  // KWComment --------------------------------------------------
  // KWComment Timings seguros (fallbacks)
  // KWComment --------------------------------------------------
  const POLL_TRACK_MS =
    Number.isFinite(CFG.pollMsTrack) ? CFG.pollMsTrack : 450;

  const POLL_VISUAL_MS =
    Number.isFinite(CFG.pollMsVisual) ? CFG.pollMsVisual : 650;

  const REHOOK_MS =
    Number.isFinite(CFG.rehookMs) ? CFG.rehookMs : 900;

  const ADAPTERS_MS =
    Number.isFinite(CFG.adaptersMs) ? CFG.adaptersMs : 1200;

  const VISUAL_RESELECT_MS =
    Number.isFinite(CFG.visualReselectMs) ? CFG.visualReselectMs : 2600;

  // KWComment --------------------------------------------------
  // KWComment CAMBIO REAL DE VIDEO
  // KWComment --------------------------------------------------
  // KWComment Algunas plataformas reutilizan el mismo <video>
  // KWComment pero cambian el contenido (src).
  // KWComment Por eso usamos una "key" del contenido.
  // KWComment --------------------------------------------------
  function getVideoContentKey(v) {
    try {
      if (!v) return "noVideo";
      return String(v.currentSrc || v.src || "noSrc");
    } catch {
      return "noVideo";
    }
  }

  function isBigVideoChange(nextVideo) {
    const prevVideo = S.currentVideo || null;
    const prevKey = S.currentVideoKey || getVideoContentKey(prevVideo);
    const nextKey = getVideoContentKey(nextVideo);

    return (
      nextVideo !== prevVideo ||
      (nextKey && nextKey !== prevKey)
    );
  }

  function markCurrentVideo(v) {
    S.currentVideo = v || null;
    S.currentVideoKey = getVideoContentKey(v);
  }

  // KWComment --------------------------------------------------
  // KWComment TIMERS: APAGAR TODO
  // KWComment --------------------------------------------------
  function stopTimers() {
    try { clearInterval(S.rehookTimer); } catch {}
    try { clearInterval(S.pollTimerTrack); } catch {}
    try { clearInterval(S.pollTimerVisual); } catch {}
    try { clearInterval(S.visualReselectTimer); } catch {}
    try { clearInterval(S.adaptersTimer); } catch {}

    S.rehookTimer = null;
    S.pollTimerTrack = null;
    S.pollTimerVisual = null;
    S.visualReselectTimer = null;
    S.adaptersTimer = null;
  }

  // KWComment --------------------------------------------------
  // KWComment APAGADO TOTAL
  // KWComment --------------------------------------------------
  // KWComment Se usa SOLO cuando:
  // KWComment - apagamos la extensión
  // KWComment - reiniciamos completamente el sistema
  // KWComment --------------------------------------------------
  function stopAll() {
    stopTimers();
    KWSR.recognition?.stop?.();

    KWSR.keepAlive?.clearFocus?.();
    KWSR.flowTiming?.cancel?.();

    try { KWSR.nonAccessiblePlatforms?.stopMenuObserver?.(); } catch {}

    try {
      if (S.currentTrack) S.currentTrack.oncuechange = null;
    } catch {}
    S.currentTrack = null;

    try { KWSR.visual?.stopVisualObserver?.(); } catch {}
    S.visualNode = null;
    S.visualSelectors = null;

    try { KWSR.visual?.resetVisualDedupe?.(); } catch {}
    try { KWSR.voice?.detenerLectura?.(); } catch {}
  }

  // KWComment --------------------------------------------------
  // KWComment ASEGURAR TIMERS SEGÚN FUENTE ACTIVA
  // KWComment --------------------------------------------------
  function ensureSourceTimers() {
    if (S.extensionActiva && ["ocr", "ai"].includes(S.effectiveFuente)) KWSR.recognition?.start?.();
    else KWSR.recognition?.stop?.();
    const wantTrack =
      S.extensionActiva && S.effectiveFuente === "track";

    const wantVisual =
      S.extensionActiva && S.effectiveFuente === "visual";

    if (!wantTrack && S.pollTimerTrack) {
      clearInterval(S.pollTimerTrack);
      S.pollTimerTrack = null;
    }

    if (wantTrack && !S.pollTimerTrack) {
      S.pollTimerTrack = setInterval(() => {
        KWSR.track?.pollTrackTick?.();
      }, POLL_TRACK_MS);
    }

    if (!wantVisual && S.pollTimerVisual) {
      clearInterval(S.pollTimerVisual);
      S.pollTimerVisual = null;
    }

    if (wantVisual && !S.pollTimerVisual) {
      S.pollTimerVisual = setInterval(() => {
        KWSR.visual?.pollVisualTick?.();
      }, POLL_VISUAL_MS);
    }

    if (!wantVisual && S.visualReselectTimer) {
      clearInterval(S.visualReselectTimer);
      S.visualReselectTimer = null;
    }

    if (wantVisual && !S.visualReselectTimer) {
      S.visualReselectTimer = setInterval(() => {
        if (!S.extensionActiva) return;
        if (S.effectiveFuente !== "visual") return;
        KWSR.visual?.visualReselectTick?.();
      }, VISUAL_RESELECT_MS);
    }
  }

  // KWComment --------------------------------------------------
  // KWComment START TIMERS BASE
  // KWComment --------------------------------------------------
  function startTimers() {
    stopTimers();

    if (S.extensionActiva && S.modoNarradorGlobal === "lector") {
      KWSR.voice?.prepareLiveRegion?.();
    }

    S.rehookTimer = setInterval(rehookTick, REHOOK_MS);

    S.adaptersTimer = setInterval(() => {
      KWSR.keepAlive?.tick?.();
      KWSR.nonAccessiblePlatforms?.tick?.();
    }, ADAPTERS_MS);

    const caps = getCaps(getPlatform());
    if (caps.nonAccessibleFixes) {
      try {
        KWSR.nonAccessiblePlatforms?.startMenuObserver?.();
      } catch {}
    }

    ensureSourceTimers();
  }

  // KWComment --------------------------------------------------
  // KWComment REINICIO FUERTE (pedido del usuario)
  // KWComment --------------------------------------------------
  function restartPipeline() {
    try { KWSR.voice?.detenerLectura?.(); } catch {}
    KWSR.recognition?.stop?.();

    try {
      if (S.currentTrack) S.currentTrack.oncuechange = null;
    } catch {}
    S.currentTrack = null;

    try { KWSR.visual?.stopVisualObserver?.(); } catch {}
    try { KWSR.visual?.resetVisualDedupe?.(); } catch {}

    S.visualNode = null;
    S.visualSelectors = null;

    S.lastTrackSeen = "";
    S.lastVisualSeen = "";
    S.lastSig = "";
    S.effectiveFuente = "visual";

    rehookTick();
    ensureSourceTimers();

    KWSR.overlay?.updateOverlayTracksList?.();
    KWSR.overlay?.updateOverlayStatus?.();
  }

  // KWComment --------------------------------------------------
  // KWComment UI LAZY (solo cuando está ON)
  // KWComment --------------------------------------------------
  function setUIVisible(visible) {
    if (!visible) {
      KWSR.overlay?.setPanelOpen?.(false);
      KWSR.overlay?.setOverlayVisible?.(false);
      return;
    }

    KWSR.overlay?.ensureOverlay?.();
    KWSR.overlay?.setOverlayVisible?.(true);
    KWSR.overlay?.setPanelOpen?.(false);
    KWSR.overlay?.updateOverlayTracksList?.();
    KWSR.overlay?.updateOverlayStatus?.();
  }

  // KWComment --------------------------------------------------
  // KWComment FIRMA DEL ESTADO ACTUAL
  // KWComment --------------------------------------------------
  function computeSignature(video, track) {
    const vSig =
      video ? (video.currentSrc || video.src || "video") : "noVideo";

    const tSig =
      track ? `${track.label}|${track.language}|${track.mode}` : "noTrack";

    let cues = 0;
    try { cues = track?.cues?.length || 0; } catch {}

    return `${vSig}|${tSig}|${cues}`;
  }

  // KWComment --------------------------------------------------
  // KWComment DECIDIR FUENTE EFECTIVA
  // KWComment --------------------------------------------------
  function pickEffectiveSource(video) {
    const hasTracks =
      KWSR.track?.videoHasUsableTracks?.(video) || false;

    const requested = S.fuenteSubGlobal || "auto";

    if (requested === "auto") {
      return hasTracks ? "track" : "visual";
    }
    return ["track", "visual", "ocr", "ai"].includes(requested) ? requested : "visual";
  }

  // KWComment --------------------------------------------------
  // KWComment REHOOK TICK (corazón del pipeline)
  // KWComment --------------------------------------------------
  function rehookTick() {
    const v = KWSR.video?.getMainVideo?.() || null;

    if (isBigVideoChange(v)) {
      markCurrentVideo(v);

      S.lastTrackSeen = "";
      S.lastVisualSeen = "";
      S.lastSig = "";

      try {
        if (S.currentTrack) S.currentTrack.oncuechange = null;
      } catch {}
      S.currentTrack = null;

      try { KWSR.visual?.stopVisualObserver?.(); } catch {}
      try { KWSR.visual?.resetVisualDedupe?.(); } catch {}

      S.visualNode = null;
      S.visualSelectors = null;

      ensureSourceTimers();

      KWSR.overlay?.updateOverlayTracksList?.();
      KWSR.overlay?.updateOverlayStatus?.();
    } else {
      if (v !== S.currentVideo) markCurrentVideo(v);
    }

    if (!S.extensionActiva) return;

    const nextFuente = pickEffectiveSource(S.currentVideo);

    if (nextFuente !== S.effectiveFuente) {
      if (S.currentTrack) { S.currentTrack.oncuechange = null; S.currentTrack = null; }
      KWSR.visual?.resetVisualDedupe?.();
      KWSR.voice?.detenerLectura?.();
      S.effectiveFuente = nextFuente;

      if (nextFuente !== "visual") {
        try { KWSR.visual?.stopVisualObserver?.(); } catch {}
      } else {
        try {
          if (S.currentTrack) S.currentTrack.oncuechange = null;
        } catch {}
        S.currentTrack = null;
      }

      ensureSourceTimers();
      S.lastSig = "";
    }

    const bestTrack =
      S.effectiveFuente === "track"
        ? KWSR.track?.pickBestTrack?.(S.currentVideo) || null
        : null;

    const sig = computeSignature(S.currentVideo, bestTrack);

    if (sig !== S.lastSig) {
      S.lastSig = sig;

      if (S.effectiveFuente === "track") {
        const ok = KWSR.track?.startTrack?.();
        if (!ok) {
          S.effectiveFuente = "visual";
          ensureSourceTimers();
          KWSR.visual?.startVisual?.();
        }
      } else if (S.effectiveFuente === "visual") {
        KWSR.visual?.startVisual?.();
      }

      KWSR.overlay?.updateOverlayStatus?.();
    }

    const caps = getCaps(getPlatform());
    if (caps.nonAccessibleFixes) {
      try {
        KWSR.nonAccessiblePlatforms?.labelControlsNearVideo?.();
      } catch {}
    }
  }

  // KWComment --------------------------------------------------
  // KWComment TOGGLE ON / OFF
  // KWComment --------------------------------------------------
  function toggleExtension() {
    if (!configReady) { whenReady(toggleExtension); return; }
    S.extensionActiva = !S.extensionActiva;

    const p = getPlatform();
    const label = platformLabel(p);

    if (S.extensionActiva) {
      setUIVisible(true);

      try { KWSR.voice?.detenerLectura?.(); } catch {}
      try { KWSR.visual?.resetVisualDedupe?.(); } catch {}

      S.lastTrackSeen = "";
      S.lastVisualSeen = "";
      S.lastSig = "";

      KWSR.voice?.cargarVozES?.();


      markCurrentVideo(KWSR.video?.getMainVideo?.() || null);
      startTimers();
      S.effectiveFuente = "visual";
      rehookTick();

    } else {

      stopAll();
      setUIVisible(false);
    }
    announceState();
  }

  // KWComment --------------------------------------------------
  // KWComment INIT (se ejecuta una sola vez)
  // KWComment --------------------------------------------------
  function init() {
    const after = () => {
      configReady = true;
      markCurrentVideo(KWSR.video?.getMainVideo?.() || null);

      if (!S.fuenteSubGlobal) S.fuenteSubGlobal = "auto";
      if (!S.modoNarradorGlobal) S.modoNarradorGlobal = "lector";

      KWSR.log?.("content cargado (pipeline listo)", {
        host: location.hostname,
        platform: getPlatform()
      });
      for (const action of readyQueue.splice(0)) action();
    };

    if (KWSR.storage?.cargarConfigDesdeStorage) {
      KWSR.storage.cargarConfigDesdeStorage(after);
    } else {
      after();
    }
  }

  // KWComment --------------------------------------------------
  // KWComment EXPORT
  // KWComment --------------------------------------------------
  KWSR.pipeline = {
    init,
    whenReady,
    describeState,
    announceState,
    setSource,
    cycleSource,
    toggleExtension,
    restartPipeline,
    rehookTick,
    startTimers,
    stopAll,
    setUIVisible
  };

})();
