// KWComment -----------------------------------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.overlay.js
// KWComment -----------------------------------------------------------------------------
// KWComment 
// KWComment Este módulo crea la UI flotante (overlay) dentro de la página:
// KWComment 
// KWComment 1) "Pill" (botón redondo) con texto "KW"
// KWComment    - Sirve para abrir/cerrar el panel
// KWComment 
// KWComment 2) "Panel" (caja)
// KWComment    - Muestra estado (ON/OFF, modo, plataforma, motor efectivo)
// KWComment    - Muestra el último subtítulo leído (solo feedback visual)
// KWComment    - Este archivo agrega el ajuste de modo; ttsSettings suma voz y velocidad.
// KWComment    - Modo de lectura: desactivado / sintetizador / lector.
// KWComment 
// KWComment    - Incluye controles accesibles del reproductor (play/pause/seek/vol/etc.)
// KWComment 
// KWComment IMPORTANTE (creación cuando hace falta):
// KWComment - Este overlay NO se crea automáticamente al cargar la página.
// KWComment - Se crea recién cuando el pipeline llama a ensureOverlay() (cuando el usuario activa ON).
// KWComment 
// KWComment DECISIÓN IMPORTANTE (para evitar confusión / bugs):
// KWComment - NO hay selector TRACK/VISUAL en el overlay.
// KWComment - NO hay selector de pista (trackIndex).
// KWComment - El motor se elige en pipeline automáticamente (TRACK si es usable, si no VISUAL).
// KWComment 
// KWComment ACCESIBILIDAD:
// KWComment - Botones con aria-label.
// KWComment - Panel simple, controlable por teclado.
// KWComment - No interferimos cuando el usuario está escribiendo (inputs/textarea/etc.).
// KWComment 
// KWComment SEGURIDAD (MV3 / recarga de extensión):
// KWComment - A veces Chrome invalida el "contexto" del content-script si la extensión se recarga
// KWComment   pero la pestaña NO se recargó.
// KWComment - Blindamos los handlers con safeExtCall() y mostramos un toast.
// KWComment 
// KWComment NOTA SOBRE "NO LEERNOS A NOSOTROS":
// KWComment - Todo el overlay vive dentro de #kathware-overlay-root.
// KWComment - El motor VISUAL debe excluir este root para NO auto-leerse.
// KWComment -----------------------------------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Construye el panel flotante y el botón KW dentro de la página.
// KWComment overlay = panel sobre la página; foco = elemento que recibe el teclado.
// KWComment ensureOverlay crea el panel; playerUIRules decide si hace falta su barra.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.overlay) return;

  const S = KWSR.state;
  const CFG = KWSR.CFG;

  // KWComment Helpers básicos (si utils no está por alguna razón, ponemos fallback)
  const clamp = KWSR.utils?.clamp || ((n, min, max) => Math.min(max, Math.max(min, n)));
  const isTyping =
    KWSR.utils?.isTyping ||
    (() => {
      const ae = document.activeElement;
      if (!ae) return false;
      const tag = (ae.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (ae.isContentEditable) return true;
      return false;
    });

  // KWComment -----------------------------------------------------------------------------
  // KWComment 1) Manejo de error: "Extension context invalidated"
  // KWComment -----------------------------------------------------------------------------
  function isContextInvalidatedError(err) {
    const msg = String(err?.message || err || "");
    return (
      msg.includes("Extension context invalidated") ||
      msg.includes("context invalidated") ||
      msg.includes("message channel closed") ||
      msg.includes("The message port closed")
    );
  }

  function notifyReloadNeeded() {
    try {
      KWSR.toast?.notify?.("⚠️ La extensión se recargó. Recargá la página (F5) y probá de nuevo.");
    } catch {}

    // KWComment Ocultamos UI para evitar interacción con un content-script “zombie”
    try { if (S.overlayPanel) S.overlayPanel.style.display = "none"; } catch {}
    try { if (S.overlayRoot)  S.overlayRoot.style.display  = "none"; } catch {}
  }

  function safeExtCall(fn) {
    try {
      // KWComment En MV3: si chrome.runtime existe pero runtime.id no, suele ser invalidación
      if (typeof chrome !== "undefined" && chrome?.runtime && !chrome.runtime.id) {
        throw new Error("Extension context invalidated.");
      }
      return fn();
    } catch (e) {
      if (isContextInvalidatedError(e)) {
        notifyReloadNeeded();
        return;
      }
      throw e;
    }
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 2) Construcción del overlay (root + panel + pill)
  // KWComment -----------------------------------------------------------------------------
  function ensureOverlay() {
    if (S.overlayRoot) {
      mountOverlay();
      return;
    }

    // KWComment Root: contenedor fijo, arriba de todo (zIndex máximo)
    const root = document.createElement("div");
    root.id = "kathware-overlay-root";
    Object.assign(root.style, {
      position: "fixed",
      right: "14px",
      bottom: "14px",
      zIndex: "2147483647",
      fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
      display: "none"
    });

    // KWComment Panel
    const panel = document.createElement("div");
    panel.id = "kathware-overlay-panel";
    Object.assign(panel.style, {
      display: "none",
      marginBottom: "10px",
      padding: "12px 14px",
      borderRadius: "12px",
      background: "rgba(0,0,0,0.80)",
      color: "#fff",
      maxWidth: "min(520px, 85vw)",
      boxShadow: "0 10px 28px rgba(0,0,0,0.30)",
      backdropFilter: "blur(6px)"
    });

    // KWComment Status
    const status = document.createElement("div");
    Object.assign(status.style, {
      opacity: ".92",
      fontSize: "13px",
      marginBottom: "8px"
    });

    // KWComment Texto: último subtítulo leído (feedback visual)
    const text = document.createElement("div");
    text.setAttribute("aria-label", "Último subtítulo detectado");
    Object.assign(text.style, {
      whiteSpace: "pre-wrap",
      fontSize: "16px",
      lineHeight: "1.35",
      padding: "8px 10px",
      borderRadius: "10px",
      background: "rgba(255,255,255,0.10)"
    });

    // KWComment Row: modo de lectura (único setting expuesto)
    const settingsRow = document.createElement("div");
    Object.assign(settingsRow.style, {
      display: "grid",
      gridTemplateColumns: "1fr",
      gap: "8px",
      marginTop: "10px"
    });

    const modoLabel = document.createElement("div");
    modoLabel.textContent = "Modo de lectura";
    Object.assign(modoLabel.style, { fontSize: "13px", opacity: ".9" });

    const modoSelect = document.createElement("select");
    modoSelect.setAttribute("aria-label", "Modo de lectura");
    modoSelect.innerHTML = `
      <option value="lector">Lector</option>
      <option value="sintetizador">Voz</option>
      <option value="off">Desactivado</option>
    `;
    Object.assign(modoSelect.style, {
      width: "100%",
      padding: "8px 10px",
      borderRadius: "10px",
      border: "0",
      outline: "none"
    });

    settingsRow.append(modoLabel, modoSelect);

    // KWComment Ayuda hotkeys (texto fijo, no interactivo)
    const hotkeys = document.createElement("div");
    hotkeys.setAttribute("aria-label", "Atajos de teclado");
    Object.assign(hotkeys.style, {
      marginTop: "10px",
      fontSize: "13px",
      opacity: ".9",
      lineHeight: "1.35"
    });
    hotkeys.textContent =
      "Atajos: Alt+Shift+K (ON/OFF) · Alt+Shift+L (cambiar modo) · Alt+Shift+O (abrir/cerrar panel)";

    // KWComment Controles del reproductor (botones)
    const controlsRow = document.createElement("div");
    controlsRow.id = "kwsr-fallback-player-controls";
    Object.assign(controlsRow.style, {
      display: "flex",
      flexWrap: "wrap",
      gap: "8px",
      marginTop: "10px"
    });

    const mkBtn = (label, onClick, aria) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (aria) b.setAttribute("aria-label", aria);
      Object.assign(b.style, {
        padding: "7px 10px",
        borderRadius: "10px",
        border: "0",
        cursor: "pointer",
        background: "rgba(255,255,255,0.14)",
        color: "#fff"
      });
      b.addEventListener("click", onClick);
      b.addEventListener("keydown", (e) => {
        // KWComment Enter/Espacio activan (a veces sitios interceptan space raro)
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          try { b.click(); } catch {}
        }
      });
      return b;
    };

    // KWComment Nota: CFG.seekBig/seekSmall deberían existir en CFG default.
    // KWComment Si no existen, esto devuelve NaN -> seekBy lo clampa, pero igual no mueve.
    // KWComment (Micro-fix opcional: setear defaults en CFG al cargar.)
    const btnPlay  = mkBtn("▶️", () => S.currentVideo?.play?.(), "Reproducir");
    const btnPause = mkBtn("⏸️", () => S.currentVideo?.pause?.(), "Pausar");
    const btnBack  = mkBtn("⏪", () => seekBy(-CFG.seekBig), "Atrasar 10 segundos");
    const btnFwd   = mkBtn("⏩", () => seekBy(+CFG.seekBig), "Adelantar 10 segundos");
    const btnMute  = mkBtn("M",   () => toggleMute(), "Silenciar / Activar sonido");
    const btnFull  = mkBtn("⛶",  () => requestFull(), "Pantalla completa");
    const btnClose = mkBtn("Cerrar", () => setPanelOpen(false), "Cerrar panel");

    controlsRow.append(btnPlay, btnPause, btnBack, btnFwd, btnMute, btnFull);

    // KWComment Composición del panel (orden: status -> texto -> modo -> hotkeys -> controles)
    panel.append(status, text, settingsRow, hotkeys, controlsRow, btnClose);

    // KWComment Pill
    const pill = document.createElement("button");
    pill.type = "button";
    pill.setAttribute("aria-label", "Abrir KathWare SubtitleReader");
    pill.textContent = "KW";
    Object.assign(pill.style, {
      width: "46px",
      height: "46px",
      borderRadius: "999px",
      border: "0",
      cursor: "pointer",
      background: "rgba(0,0,0,0.80)",
      color: "#fff",
      fontWeight: "800",
      letterSpacing: ".5px",
      boxShadow: "0 10px 28px rgba(0,0,0,0.30)"
    });

    pill.addEventListener("click", () => {
      const open = panel.style.display !== "none";
      setPanelOpen(!open);
    });

    root.append(panel, pill);

    // KWComment Guardamos referencias
    S.overlayRoot = root;
    S.overlayPanel = panel;
    S.overlayPill = pill;
    S.overlayStatus = status;
    S.overlayText = text;
    S.overlayModoSelect = modoSelect;
    mountOverlay();

    // KWComment -----------------------------------------------------------------------------
    // KWComment 3) Listener de modo (blindado con safeExtCall)
    // KWComment -----------------------------------------------------------------------------
    modoSelect.addEventListener("change", () => {
      safeExtCall(() => {
        S.modoNarradorGlobal = modoSelect.value;

        // KWComment Persistimos para popup / próximas cargas
        try { KWSR.api?.storage?.local?.set?.({ modoNarrador: S.modoNarradorGlobal }); } catch {}

        // KWComment El cambio de salida cancela también cualquier reintento de la anterior.
        try { KWSR.voice?.detenerLectura?.(); } catch {}
        if (S.extensionActiva && S.modoNarradorGlobal === "lector") {
          try { KWSR.voice?.prepareLiveRegion?.(); } catch {}
        }

        updateOverlayStatus();
      });
    });
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 3) Mostrar / ocultar overlay y panel
  // KWComment -----------------------------------------------------------------------------
  function mountOverlay() {
    const root = S.overlayRoot;
    if (!root) return;
    // KWComment Un overlay fuera del elemento fullscreen queda detrás de la capa superior que usa el navegador.
    const fullscreen = document.fullscreenElement;
    const host = fullscreen && !fullscreen.matches("video,audio")
      ? fullscreen : document.documentElement;
    if (root.parentElement !== host) host.appendChild(root);
  }

  document.addEventListener("fullscreenchange", mountOverlay);

  function setOverlayVisible(visible) {
    if (!S.overlayRoot) return;
    mountOverlay();
    S.overlayRoot.style.display = visible ? "block" : "none";
    if (!visible) {
      try { S.overlayPanel.style.display = "none"; } catch {}
    }
  }

  function setPanelOpen(open) {
    ensureOverlay();
    setOverlayVisible(true);
    S.overlayPanel.style.display = open ? "block" : "none";
  }

  function updateOverlayText(t) {
    if (!S.overlayRoot) return;

    const str = String(t ?? "");

    // KWComment Si no querés feedback visual, poné CFG.overlayShowText = false
    if (CFG.overlayShowText === false) {
      S.overlayText.textContent = "";
      return;
    }

    S.overlayText.textContent = str;

    // KWComment Si querés abrir panel al llegar subtítulos:
    if (CFG.autoOpenPanelOnSubs && str.trim()) setPanelOpen(true);
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 4) Status (simple y “verdadero”)
  // KWComment -----------------------------------------------------------------------------
  function updateOverlayStatus() {
    if (!S.overlayRoot) return;
    mountOverlay();

    const p = KWSR.platforms?.getPlatform?.() || "generic";
    const label = KWSR.platforms?.platformLabel?.(p) || "Sitio";

    const enabled = S.extensionActiva ? "🟢 ON" : "🔴 OFF";

    const modeEmoji =
      S.modoNarradorGlobal === "lector" ? "🧏" :
      S.modoNarradorGlobal === "sintetizador" ? "🗣️" : "🙊";

    // KWComment Motor efectivo (info, no editable desde overlay)
    const engine =
      (S.effectiveFuente === "track") ? "🎛️ TRACK" :
      (S.effectiveFuente === "visual") ? "👀 VISUAL" :
      (S.effectiveFuente === "ocr") ? "🔎 OCR local" :
      (S.effectiveFuente === "ai") ? "IA" :
      "🤖 AUTO";

    if (S.overlayModoSelect) S.overlayModoSelect.value = S.modoNarradorGlobal || "lector";

    S.overlayStatus.textContent = `${enabled} ${modeEmoji} | ${engine} | ${label}`;
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 5) “API” que el pipeline espera (compat): no rompemos llamadas viejas
  // KWComment -----------------------------------------------------------------------------
  function updateOverlayTracksList() {
    // KWComment Ya NO hay selector de pista.
    // KWComment Dejamos esta función como “compat” para que pipeline pueda llamarla sin romper.
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 6) Helpers del reproductor (botones + hotkeys)
  // KWComment -----------------------------------------------------------------------------
  function seekBy(delta) {
    const v = S.currentVideo;
    if (!v) return;

    try {
      const d = Number(delta || 0);
      if (!Number.isFinite(d) || d === 0) return;

      const dur = Number.isFinite(v.duration) ? v.duration : (v.currentTime + d);
      v.currentTime = clamp((v.currentTime || 0) + d, 0, dur);
    } catch {}
  }

  function toggleMute() {
    const v = S.currentVideo;
    if (!v) return;
    try { v.muted = !v.muted; } catch {}
  }

  function requestFull() {
    const v = S.currentVideo;
    if (!v) return;

    // KWComment Usar el contenedor existente conserva controles y anuncios en el mismo
    // KWComment ámbito. No envolver ni mover el video de una plataforma.
    const root = KWSR.keepAlive?.playerRoot?.(v);
    const target = root && root !== v && root.contains(v) &&
      !/^(HTML|BODY|VIDEO|AUDIO|IFRAME|OBJECT|EMBED|CANVAS|IMG)$/.test(root.tagName) &&
      typeof root.requestFullscreen === "function" ? root : v;
    if (target === v) {
      try {
        KWSR.toast?.notify?.("⚠️ En pantalla completa nativa la lectura automática puede fallar.");
      } catch {}
    }
    const failed = () => {
      try { KWSR.toast?.notify?.("No se pudo activar la pantalla completa."); } catch {}
    };
    try {
      const pending = target.requestFullscreen?.();
      pending?.catch?.(failed);
    } catch { failed(); }
  }

  function toggleCaptions() {
    const v = S.currentVideo;
    if (!v?.textTracks?.length) {
      try { KWSR.toast?.notify?.("⚠️ No hay pistas de subtítulos para alternar."); } catch {}
      return;
    }

    const t = S.currentTrack || KWSR.track?.pickBestTrack?.(v);
    if (!t) return;

    try {
      if (t.mode === "showing") t.mode = "hidden";
      else t.mode = "showing";

      S.currentTrack = t;
      updateOverlayStatus();

      try { KWSR.toast?.notify?.(`CC: ${t.mode === "showing" ? "ON" : "OFF"}`); } catch {}
    } catch {}
  }

  function handlePlayerHotkeys(e) {
    if (!S.extensionActiva) return false;
    if (isTyping()) return false;

    // KWComment No chocamos con combinaciones del sistema/lectores
    if (e.ctrlKey || e.altKey || e.metaKey) return false;

    const panelOpen = S.overlayPanel && S.overlayPanel.style.display !== "none";

    // KWComment Player hotkeys solo si el panel está abierto, salvo plataformas “difíciles”
    const p = KWSR.platforms?.getPlatform?.() || "generic";
    const caps = KWSR.platforms?.platformCapabilities?.(p) || { nonAccessibleFixes: false };
    if (!panelOpen && !caps.nonAccessibleFixes) return false;

    const key = (e.key || "").toLowerCase();

    if (key === "k" || key === " ") {
      e.preventDefault();
      const v = S.currentVideo;
      if (!v) return true;
      try { v.paused ? v.play() : v.pause(); } catch {}
      return true;
    }

    if (key === "arrowleft")  { e.preventDefault(); seekBy(e.shiftKey ? -(CFG.seekBig || 10) : -(CFG.seekSmall || 5)); return true; }
    if (key === "arrowright") { e.preventDefault(); seekBy(e.shiftKey ? +(CFG.seekBig || 10) : +(CFG.seekSmall || 5)); return true; }
    if (key === "j") { e.preventDefault(); seekBy(-(CFG.seekBig || 10)); return true; }
    if (key === "l") { e.preventDefault(); seekBy( +(CFG.seekBig || 10)); return true; }
    if (key === "m") { e.preventDefault(); toggleMute(); return true; }
    if (key === "c") { e.preventDefault(); toggleCaptions(); return true; }
    if (key === "f") { e.preventDefault(); requestFull(); return true; }

    if (key === "arrowup") {
      e.preventDefault();
      const v = S.currentVideo;
      if (!v) return true;
      try { v.volume = clamp((v.volume ?? 1) + (CFG.volStep || 0.05), 0, 1); } catch {}
      return true;
    }

    if (key === "arrowdown") {
      e.preventDefault();
      const v = S.currentVideo;
      if (!v) return true;
      try { v.volume = clamp((v.volume ?? 1) - (CFG.volStep || 0.05), 0, 1); } catch {}
      return true;
    }

    return false;
  }

  // KWComment Export público
  KWSR.overlay = {
    ensureOverlay,
    setOverlayVisible,
    setPanelOpen,
    updateOverlayText,
    updateOverlayTracksList, // KWComment compat
    updateOverlayStatus,
    handlePlayerHotkeys
  };

})();
