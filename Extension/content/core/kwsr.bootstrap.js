// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.bootstrap.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment ARCHIVO: bootstrap (arranque)
// KWComment - Es el PRIMER archivo del content-script.
// KWComment - Prepara el objeto compartido, las opciones, el estado y la carga de ajustes.
// KWComment 
// KWComment NO debe hacer:
// KWComment - NO UI
// KWComment - NO timers/observers
// KWComment - NO lectura de subtítulos
// KWComment 
// KWComment Regla de oro:
// KWComment - Seguro para ejecutar 1 sola vez.
// KWComment - Si se ejecuta 2 veces: bugs graves (duplicados, timers dobles).
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Prepara los datos compartidos antes de iniciar los demás archivos.
// KWComment CFG guarda opciones; state guarda lo que está ocurriendo ahora.
// KWComment Por ejemplo: la velocidad es una opción; el video actual es un estado.
// KWComment 

(() => {
  // KWComment --------------------------------------------------
  // KWComment Guarda anti-doble-carga
  // KWComment --------------------------------------------------
  if (window.KWSR) return;

  // KWComment --------------------------------------------------
  // KWComment Detección de API de extensión
  // KWComment - Chromium: chrome
  // KWComment - Firefox: browser (a veces también chrome)
  // KWComment --------------------------------------------------
  const api =
    (typeof chrome !== "undefined" && chrome?.runtime) ? chrome :
    (typeof browser !== "undefined" && browser?.runtime) ? browser :
    null;
  const manifest = api?.runtime?.getManifest?.() || {};

  // KWComment --------------------------------------------------
  // KWComment Objeto central KWSR (namespace)
  // KWComment --------------------------------------------------
  const KWSR = {
    version: manifest.version_name || manifest.version || "3.1.0-beta.3",
    api,

    // KWComment ------------------------------------------------
    // KWComment CFG: configuración técnica (defaults)
    // KWComment - No es estado vivo.
    // KWComment - Se puede pisar desde storage o debug.
    // KWComment ------------------------------------------------
    CFG: {
      // KWComment Debug
      debug: false,
      debugVisual: false,

      // KWComment Logs remotos (opt-in)
      allowRemoteLogs: false,

      // KWComment Hotkeys (si se usa, viene de storage)
      hotkeys: null,

      // KWComment Timings (coherentes con pipeline actual)
      rehookMs: 900,
      pollMsTrack: 450,
      pollMsVisual: 650,
      visualReselectMs: 2600,
      adaptersMs: 1200,

      // KWComment Controles del reproductor
      seekSmall: 5,
      seekBig: 10,
      volStep: 0.05,

      // KWComment Dedupe / anti-eco (global)
      echoMs: 380,
      cooldownMs: 650,

      // KWComment TRACK
      trackEchoMs: 350,

      // KWComment TTS watchdog
      ttsEchoMs: 350,
      ttsStartTimeoutMs: 10000,
      ttsWatchdogMs: 15000,
      ttsRetryDelayMs: 500,
      ttsMaxRetries: 1,

      // KWComment UI
      autoOpenPanelOnSubs: false,
      overlayShowText: false
    },

    // KWComment ------------------------------------------------
    // KWComment state: estado vivo del sistema
    // KWComment ------------------------------------------------
    state: {
      // KWComment Overlay / UI
      overlayRoot: null,
      overlayPanel: null,
      overlayPill: null,
      overlayStatus: null,
      overlayText: null,
      overlayModoSelect: null,

      // KWComment Toast
      toastEl: null,
      toastTimer: null,
      toastLiveRegion: null,

      // KWComment Settings usuario
      extensionActiva: false,
      modoNarradorGlobal: "lector", // KWComment lector | sintetizador | off
      fuenteSubGlobal: "auto",      // KWComment auto | track | visual | ocr | ai
      trackIndexGlobal: 0,

      // KWComment Fuente efectiva real (decidida por pipeline)
      effectiveFuente: "visual",

      // KWComment Motor de lectura
      voiceES: null,
      liveRegion: null,

      // KWComment Video / track actual
      currentVideo: null,
      currentVideoKey: "",
      currentTrack: null,

      // KWComment Timers / observers
      pollTimerTrack: null,
      rehookTimer: null,
      pollTimerVisual: null,
      visualReselectTimer: null,
      adaptersTimer: null,

      visualObserver: null,
      visualObserverActive: false,

      // KWComment VISUAL
      visualNode: null,
      visualSelectors: null,
      visualSelectorUsed: null,
      visualDirty: false,
      visualDirtyAt: 0,
      _visualScheduled: false,

      // KWComment Dedupe global (voice)
      lastEmitText: "",
      lastEmitAt: 0,
      lastEmitStrictKey: "",
      lastEmitLooseKey: "",
      lastEmitVideoTimeSec: null,

      // KWComment TRACK dedupe (track.js)
      lastTrackSeen: "",
      lastTrackKey: "",
      lastTrackAt: 0,

      // KWComment VISUAL dedupe (visual.js)
      lastVisualSeen: "",
      _visualLastAt: 0,
      _visualLastText: "",
      _visualLastKey: "",
      _visualLastStrict: "",
      _visualLastLoose: "",
      _visualLastVideoTimeSec: null,

      // KWComment Rehook
      lastSig: "",

      // KWComment Plataformas no accesibles (adapter)
      lastNonAccControlsSig: "",
      lastNonAccLabeledCount: 0,
      nonAccMenuObserver: null,
      nonAccMenusProcessed: null // KWComment lazy init en el adapter
    }
  };

  // KWComment Exponer KWSR globalmente
  window.KWSR = KWSR;

  // KWComment --------------------------------------------------
  // KWComment Sistema de logs
  // KWComment - console solo si debug
  // KWComment - remoto solo si allowRemoteLogs (opt-in)
  // KWComment --------------------------------------------------
  const safeStringify = (x) => {
    try {
      if (typeof x === "string") return x;
      return JSON.stringify(x);
    } catch {
      try { return String(x); } catch { return "[unstringifiable]"; }
    }
  };

  const toMsg = (arr) => arr.map(safeStringify).join(" ");
  const debugLogs = [];
  const rememberDebugLog = (level, args) => {
    if (!KWSR.CFG.debug) return;
    debugLogs.push({ ts: new Date().toISOString(), level, msg: toMsg(args).slice(0, 4000) });
    if (debugLogs.length > 100) debugLogs.splice(0, debugLogs.length - 100);
  };
  // KWComment Registros de esta página, en memoria. Adjuntarlos al borrador es optativo.
  KWSR.getDebugLogs = () => debugLogs.map(entry => ({ ...entry }));

  KWSR.emitLog = (level, payload = {}) => {
    try {
      if (!KWSR.CFG.allowRemoteLogs) return;
      if (!KWSR.api?.runtime?.sendMessage) return;

      KWSR.api.runtime.sendMessage({
        action: "logEvent",
        payload: {
          level,
          version: KWSR.version,
          url: location.href,
          platform: KWSR.platforms?.getPlatform?.() || "unknown",
          ...payload
        }
      }, () => void KWSR.api?.runtime?.lastError);
    } catch {}
  };

  KWSR.log = (...a) => {
    rememberDebugLog("log", a);
    if (KWSR.CFG.debug) console.log("[KathWare]", ...a);
    KWSR.emitLog("log", { msg: toMsg(a) });
  };

  KWSR.warn = (...a) => {
    rememberDebugLog("warn", a);
    if (KWSR.CFG.debug) console.warn("[KathWare]", ...a);
    KWSR.emitLog("warn", { msg: toMsg(a) });
  };

  KWSR.error = (...a) => {
    rememberDebugLog("error", a);
    console.error("[KathWare]", ...a);
    KWSR.emitLog("error", { msg: toMsg(a) });
  };

  // KWComment --------------------------------------------------
  // KWComment Storage loader
  // KWComment - Lee configuración persistida y aplica sobre CFG/state.
  // KWComment --------------------------------------------------
  KWSR.storage = {
    cargarConfigDesdeStorage(cb) {
      if (!KWSR.api?.storage?.local) {
        cb && cb();
        return;
      }

      KWSR.api.storage.local.get(
        ["modoNarrador", "fuenteSub", "trackIndex", "debug", "debugVisual", "hotkeys", "allowRemoteLogs"],
        (data) => {
          try {
            if (typeof data?.debug === "boolean") KWSR.CFG.debug = data.debug;
            if (typeof data?.debugVisual === "boolean") KWSR.CFG.debugVisual = data.debugVisual;
            if (typeof data?.allowRemoteLogs === "boolean") KWSR.CFG.allowRemoteLogs = data.allowRemoteLogs;

            if (data?.modoNarrador) KWSR.state.modoNarradorGlobal = data.modoNarrador;
            if (data?.fuenteSub) KWSR.state.fuenteSubGlobal = data.fuenteSub;

            if (typeof data?.trackIndex !== "undefined") {
              const n = Number(data.trackIndex);
              KWSR.state.trackIndexGlobal = Number.isFinite(n) ? n : 0;
            }

            if (data?.hotkeys && typeof data.hotkeys === "object") {
              KWSR.CFG.hotkeys = { ...(KWSR.CFG.hotkeys || {}), ...data.hotkeys };
            }
          } catch {}
          cb && cb();
        }
      );
    }
  };

})();
