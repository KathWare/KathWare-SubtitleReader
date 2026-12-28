// KWComment -----------------------------------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.toast.js
// KWComment -----------------------------------------------------------------------------
// KWComment 
// KWComment Qué es esto:
// KWComment - Un "toast" es un cartelito breve (visual) que aparece y desaparece,
// KWComment   para avisar cosas como "ON", "OFF", "falló la voz", etc.
// KWComment 
// KWComment Qué hace este módulo:
// KWComment 1) Crea un toast visual (#kw-toast) cuando hace falta (lazy).
// KWComment 2) Anuncia accesible (SR/braille) de forma independiente a subtítulos:
// KWComment 
// KWComment    Preferencia:
// KWComment    - Si existe KWSR.voice.pushToLiveRegion(): lo usamos (UN solo live region global).
// KWComment 
// KWComment    Fallback:
// KWComment    - Si voice aún no está disponible, creamos una live region propia (#kw-toast-live).
// KWComment 
// KWComment Importante:
// KWComment - No debe romper si la extensión está OFF.
// KWComment - Debe ser fácil de excluir del motor VISUAL (por id).
// KWComment -----------------------------------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Muestra y anuncia avisos breves, por ejemplo al activar la extensión.
// KWComment aria-live es una zona cuyo texto puede anunciar el lector de pantalla.
// KWComment Buscá notify para seguir el recorrido de un aviso.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.toast) return;

  const S = KWSR.state;

  // KWComment -----------------------------------------------------------------------------
  // KWComment 1) Toast visual
  // KWComment -----------------------------------------------------------------------------
  function ensureToastEl() {
    if (S.toastEl) return S.toastEl;

    const el = document.createElement("div");
    el.id = "kw-toast";

    // KWComment Importante:
    // KWComment - Evitamos aria-live acá para NO provocar lecturas “dobles”
    // KWComment   (la parte accesible la manejamos por live region dedicada).
    el.setAttribute("role", "presentation");

    Object.assign(el.style, {
      position: "fixed",
      top: "1rem",
      right: "1rem",
      background: "rgba(0,0,0,0.85)",
      color: "#fff",
      padding: "0.75rem 1rem",
      borderRadius: "10px",
      zIndex: "2147483647",
      fontSize: "14px",
      maxWidth: "min(520px, 70vw)",
      boxShadow: "0 10px 28px rgba(0,0,0,0.32)",
      pointerEvents: "none"
    });

    document.documentElement.appendChild(el);
    S.toastEl = el;
    return el;
  }

  // KWComment -----------------------------------------------------------------------------
  // KWComment 2) Live region fallback (solo si no existe KWSR.voice.pushToLiveRegion)
  // KWComment -----------------------------------------------------------------------------
  function ensureToastLiveRegion() {
    if (S.toastLiveRegion) return S.toastLiveRegion;

    const div = document.createElement("div");
    div.id = "kw-toast-live";
    div.setAttribute("role", "alert");
    div.setAttribute("aria-live", "assertive");
    div.setAttribute("aria-atomic", "true");

    Object.assign(div.style, {
      position: "fixed",
      left: "-9999px",
      top: "0",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clip: "rect(1px, 1px, 1px, 1px)",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap"
    });

    alertHost().appendChild(div);
    S.toastLiveRegion = div;
    return div;
  }

  // KWComment Avisos separados de la cola de subtítulos: detenerLectura no los borra.
  let announceTimer = null;
  function alertHost() {
    const full = document.fullscreenElement;
    return full && !["VIDEO", "IFRAME"].includes(full.tagName) ? full : document.documentElement;
  }
  function announce(msg) {
    const text = String(msg ?? "").trim();
    if (!text) return;
    try {
      const lr = ensureToastLiveRegion();
      const host = alertHost();
      if (lr.parentNode !== host) host.appendChild(lr);
      clearTimeout(announceTimer);
      lr.textContent = "";
      announceTimer = setTimeout(() => {
        if (S.toastLiveRegion === lr) lr.textContent = text;
      }, 100);
    } catch {}
  }
  document.addEventListener("fullscreenchange", () => {
    const lr = S.toastLiveRegion;
    if (lr && lr.parentNode !== alertHost()) {
      const text = lr.textContent;
      alertHost().appendChild(lr);
      if (text) announce(text);
    }
  });

  // KWComment -----------------------------------------------------------------------------
  // KWComment 3) API pública
  // KWComment -----------------------------------------------------------------------------
  function notify(msg, opts = {}) {
    const text = String(msg ?? "").trim();
    if (!text) return;

    const durationMs = Number.isFinite(opts.durationMs) ? opts.durationMs : 2000;
    const announceToSR = (typeof opts.announceToSR === "boolean") ? opts.announceToSR : true;
    const logToConsole = (typeof opts.logToConsole === "boolean") ? opts.logToConsole : true;

    if (logToConsole) {
      try { KWSR.log?.("toast", { msg: text }); } catch {}
    }

    if (announceToSR) announce(text);

    try {
      const el = ensureToastEl();
      el.textContent = text;

      if (S.toastTimer) clearTimeout(S.toastTimer);
      S.toastTimer = setTimeout(() => {
        if (S.toastEl) S.toastEl.textContent = "";
      }, durationMs);
    } catch {}
  }

  function clear() {
    clearTimeout(announceTimer);
    try { if (S.toastTimer) clearTimeout(S.toastTimer); } catch {}
    S.toastTimer = null;

    if (S.toastEl) {
      try { S.toastEl.remove(); } catch {}
      S.toastEl = null;
    }

    // KWComment Solo removemos el fallback live region si lo creamos nosotros
    if (S.toastLiveRegion) {
      try { S.toastLiveRegion.remove(); } catch {}
      S.toastLiveRegion = null;
    }
  }

  KWSR.toast = { notify, clear };
  ensureToastLiveRegion();

})();