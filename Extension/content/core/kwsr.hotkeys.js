// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.hotkeys.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment OBJETIVO
// KWComment --------
// KWComment Este módulo es el “puente” entre:
// KWComment 
// KWComment 1) Teclas presionadas dentro de la página (hotkeys fallback).
// KWComment 2) Mensajes que llegan desde background o popup (MV3).
// KWComment 3) El inicio del motor principal: al final llama KWSR.pipeline.init().
// KWComment 
// KWComment RUTA DE LECTURA RÁPIDA (para no perderse)
// KWComment ----------------------------------------
// KWComment 1) DEFAULT_HOTKEYS + matchHotkey()  -> cómo detectamos atajos.
// KWComment 2) Listener keydown (captura)       -> qué acciones dispara.
// KWComment 3) runtime.onMessage listener       -> órdenes externas.
// KWComment 4) Export mínimo + pipeline.init()  -> conexión con el core.
// KWComment 
// KWComment POR QUÉ EXISTE UN "FALLBACK" DE HOTKEYS
// KWComment --------------------------------------
// KWComment En MV3, chrome.commands (definido en el manifest) funciona,
// KWComment pero puede fallar según:
// KWComment - navegador
// KWComment - layout de teclado
// KWComment - sistema operativo
// KWComment - foco de la página
// KWComment 
// KWComment Por eso escuchamos keydown directamente en el documento
// KWComment como mecanismo de respaldo.
// KWComment 
// KWComment PRINCIPIOS IMPORTANTES (accesibilidad + estabilidad)
// KWComment ----------------------------------------------------
// KWComment - Usamos Alt + Shift (sin Ctrl) para evitar conflictos con lectores de pantalla.
// KWComment - Cuando la extensión está OFF: NO creamos UI.
// KWComment - Cuando está ON: habilitamos panel y hotkeys del reproductor.
// KWComment 
// KWComment ZONA DELICADA (mensajes MV3)
// KWComment ----------------------------
// KWComment - En onMessage: solo retornamos true si realmente respondemos async.
// KWComment - Si respondemos async, SIEMPRE garantizamos sendResponse,
// KWComment   usando un safety-timeout para evitar warnings.
// KWComment 
// KWComment GLOSARIO MINI (sin humo)
// KWComment ------------------------
// KWComment - fallback: mecanismo de respaldo.
// KWComment - async: algo que termina más tarde.
// KWComment - capturing: escuchar eventos antes que la página.
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Convierte atajos y mensajes del navegador en acciones.
// KWComment Un listener es una función que espera un evento, como pulsar una tecla.
// KWComment Para seguir una acción, empezá por el comentario HOTKEYS IN-PAGE.
// KWComment 

(() => {
  // KWComment --------------------------------------------------
  // KWComment GUARDA DE DOBLE CARGA
  // KWComment --------------------------------------------------
  // KWComment - Si window.KWSR no existe, no hacemos nada.
  // KWComment - Si este módulo ya fue cargado (KWSR.hotkeys existe),
  // KWComment   salimos para evitar duplicar listeners.
  // KWComment --------------------------------------------------
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.hotkeys) return;

  const S = KWSR.state;
  const CFG = KWSR.CFG;

  // KWComment --------------------------------------------------
  // KWComment HOTKEYS POR DEFECTO (sin Ctrl)
  // KWComment --------------------------------------------------
  // KWComment - Toggle ON/OFF: Alt + Shift + K
  // KWComment - Abrir/Cerrar panel: Alt + Shift + O
  // KWComment - Cambiar modo: Alt + Shift + L
  // KWComment 
  // KWComment Nota:
  // KWComment El comando del manifest también usa Alt+Shift+K.
  // KWComment Esto es el fallback in-page.
  // KWComment --------------------------------------------------
  const DEFAULT_HOTKEYS = {
    toggle: { alt: true, shift: true, key: "k" },
    panel:  { alt: true, shift: true, key: "o" },
    mode:   { alt: true, shift: true, key: "l" },
    source: { alt: true, shift: true, key: "m" }
  };

  // KWComment --------------------------------------------------
  // KWComment MERGE DE HOTKEYS
  // KWComment --------------------------------------------------
  // KWComment - Si no hay hotkeys custom -> usamos defaults.
  // KWComment - Si hay hotkeys custom -> mergeamos con defaults.
  // KWComment 
  // KWComment Motivo:
  // KWComment El usuario puede cambiar solo una parte sin romper todo.
  // KWComment --------------------------------------------------
  if (!CFG.hotkeys) {
    CFG.hotkeys = { ...DEFAULT_HOTKEYS };
  } else {
    CFG.hotkeys = {
      toggle: { ...DEFAULT_HOTKEYS.toggle, ...(CFG.hotkeys.toggle || {}) },
      panel:  { ...DEFAULT_HOTKEYS.panel,  ...(CFG.hotkeys.panel  || {}) },
      mode:   { ...DEFAULT_HOTKEYS.mode,   ...(CFG.hotkeys.mode   || {}) },
      source: { ...DEFAULT_HOTKEYS.source, ...(CFG.hotkeys.source || {}) }
    };
  }

  // KWComment --------------------------------------------------
  // KWComment matchHotkey(event, hotkey)
  // KWComment --------------------------------------------------
  // KWComment Devuelve true si:
  // KWComment - La tecla coincide
  // KWComment - Alt y Shift coinciden
  // KWComment - NO se presionan Ctrl ni Meta
  // KWComment 
  // KWComment Normalizamos e.key a minúsculas.
  // KWComment --------------------------------------------------
  function matchHotkey(e, hk) {
    const key = String(e.key || "").toLowerCase();
    const hkKey = String(hk?.key || "").toLowerCase();

    return (
      key === hkKey &&
      !!e.altKey === !!hk.alt &&
      !!e.shiftKey === !!hk.shift &&
      e.ctrlKey === false &&
      e.metaKey === false
    );
  }

  // KWComment --------------------------------------------------
  // KWComment HOTKEYS IN-PAGE (fallback)
  // KWComment --------------------------------------------------
  // KWComment Listener keydown en modo captura:
  // KWComment - Se ejecuta antes que la página.
  // KWComment - Solo bloqueamos el evento si realmente usamos el atajo.
  // KWComment --------------------------------------------------
  const recentCommands = new Map();
  function executeCommand(action) {
    const now = Date.now();
    if (recentCommands.has(action) && now - recentCommands.get(action) < 450) return;
    recentCommands.set(action, now);
    if (action === "toggleExtension") KWSR.pipeline?.toggleExtension?.();
    if (action === "cycleSubtitleSource") KWSR.pipeline?.cycleSource?.();
  }
  document.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (matchHotkey(e, CFG.hotkeys.source)) {
      e.preventDefault();
      e.stopPropagation();
      executeCommand("cycleSubtitleSource");
      return;
    }
    // KWComment 1) Toggle ON / OFF
    if (matchHotkey(e, CFG.hotkeys.toggle)) {
      e.preventDefault();
      e.stopPropagation();
      KWSR.log?.("Hotkey toggle (fallback)");
      executeCommand("toggleExtension");
      return;
    }

    // KWComment 2) Ciclar modo (lector / sintetizador / off)
    if (matchHotkey(e, CFG.hotkeys.mode)) {
      e.preventDefault();
      e.stopPropagation();

      const order = ["lector", "sintetizador", "off"];
      const i = order.indexOf(S.modoNarradorGlobal);
      S.modoNarradorGlobal = order[(i + 1) % order.length];

      try {
        KWSR.api?.storage?.local?.set?.({
          modoNarrador: S.modoNarradorGlobal
        });
      } catch {}

      KWSR.toast?.notify?.(`Modo: ${S.modoNarradorGlobal}`);

      KWSR.voice?.detenerLectura?.();
      if (S.extensionActiva && S.modoNarradorGlobal === "lector") {
        KWSR.voice?.prepareLiveRegion?.();
      }

      KWSR.overlay?.updateOverlayStatus?.();
      KWSR.log?.("Hotkey mode cycle", { modo: S.modoNarradorGlobal });
      return;
    }

    // KWComment 3) Abrir / cerrar panel (solo si está ON)
    if (matchHotkey(e, CFG.hotkeys.panel)) {
      if (!S.extensionActiva) return;

      e.preventDefault();
      e.stopPropagation();

      KWSR.overlay?.ensureOverlay?.();
      const open = S.overlayPanel &&
                   S.overlayPanel.style.display !== "none";

      KWSR.overlay?.setPanelOpen?.(!open);
      KWSR.log?.("Hotkey panel toggle", { open: !open });
      return;
    }

    // KWComment 4) Hotkeys del reproductor (si existen)
    if (KWSR.overlay?.handlePlayerHotkeys?.(e)) return;

  }, true);

  // KWComment --------------------------------------------------
  // KWComment MENSAJES DESDE BACKGROUND / POPUP
  // KWComment --------------------------------------------------
  const api = KWSR.api;
  if (api?.runtime?.onMessage) {
    api.runtime.onMessage.addListener((message, sender, sendResponse) => {
      let responded = false;

      const safeRespond = (payload) => {
        if (responded) return;
        responded = true;
        try { sendResponse(payload); } catch {}
      };

      let safetyTimer = null;
      const armSafety = () => {
        safetyTimer = setTimeout(() => {
          safeRespond({ status: "ok", note: "safety-timeout" });
        }, 1500);
      };
      const clearSafety = () => {
        if (safetyTimer) clearTimeout(safetyTimer);
        safetyTimer = null;
      };

      try {
        if (message?.action === "getSubtitleStatus" || message?.action === "getDiagnostics") {
          const technical = message.action === "getDiagnostics" && message.includeTechnical === true;
          safeRespond({
            status: "ok",
            support: KWSR.betaTools?.getSupportState?.() || null,
            ...(message.action === "getDiagnostics" ? { pageUrl: location.href } : {}),
            ...(technical ? {
              diagnostic: KWSR.betaTools?.getDebugState?.() || null,
              logs: KWSR.getDebugLogs?.() || []
            } : {})
          });
          return false;
        }

        if (message?.action === "setDebug") {
          KWSR.betaTools?.setDebug?.(message.enabled === true);
          safeRespond({ status: "ok", support: KWSR.betaTools?.getSupportState?.() || null });
          return false;
        }

        if (message?.action === "cycleSubtitleSource") {
          executeCommand("cycleSubtitleSource");
          safeRespond({ status: "ok" });
          return false;
        }

        if (message?.action === "toggleExtension") {
          executeCommand("toggleExtension");
          safeRespond({ status: "ok" });
          return false;
        }

        if (message?.action === "toggleNarrator") {
          KWSR.warn?.("toggleNarrator deprecated");
          executeCommand("toggleExtension");
          safeRespond({ status: "ok" });
          return false;
        }

        if (message?.action === "updateSettings") {
          armSafety();
          KWSR.storage?.cargarConfigDesdeStorage?.(() => {
            if (S.extensionActiva) {
              KWSR.overlay?.updateOverlayStatus?.();
              KWSR.overlay?.updateOverlayTracksList?.();
              KWSR.pipeline?.restartPipeline?.();
            }
            clearSafety();
            safeRespond({ status: "ok" });
          });
          return true;
        }

        if (message?.action === "setTrack") {
          const idx = Number(message.index);
          if (Number.isFinite(idx)) {
            S.trackIndexGlobal = idx;
            try {
              api?.storage?.local?.set?.({ trackIndex: idx });
            } catch {}
            if (S.extensionActiva) {
              KWSR.pipeline?.restartPipeline?.();
            }
            KWSR.overlay?.updateOverlayTracksList?.();
            KWSR.overlay?.updateOverlayStatus?.();
          }
          safeRespond({ status: "ok" });
          return false;
        }

        if (message?.type === "getTracks") {
          const v = KWSR.video?.getMainVideo?.();
          const tracks = v?.textTracks
            ? Array.from(v.textTracks).map(t => ({
                label: t.label || t.language || "Pista",
                language: t.language || ""
              }))
            : [];
          safeRespond({ tracks });
          return false;
        }

        if (message?.action === "toggleOverlayPanel") {
          if (!S.extensionActiva) {
            safeRespond({ status: "off" });
            return false;
          }
          KWSR.overlay?.ensureOverlay?.();
          const open = S.overlayPanel &&
                       S.overlayPanel.style.display !== "none";
          KWSR.overlay?.setPanelOpen?.(!open);
          safeRespond({ status: "ok" });
          return false;
        }

        safeRespond({ status: "noop" });
        return false;

      } catch (e) {
        KWSR.error?.("onMessage error", e);
        safeRespond({ status: "error" });
        return false;
      }
    });
  }

  // KWComment --------------------------------------------------
  // KWComment EXPORT MÍNIMO
  // KWComment --------------------------------------------------
  KWSR.hotkeys = { matchHotkey };

  // KWComment --------------------------------------------------
  // KWComment ENTRYPOINT FINAL
  // KWComment --------------------------------------------------
  // KWComment Inicializa el pipeline del core.
  // KWComment El pipeline decide si crear UI o no.
  // KWComment --------------------------------------------------
  KWSR.pipeline?.init?.();

})();
