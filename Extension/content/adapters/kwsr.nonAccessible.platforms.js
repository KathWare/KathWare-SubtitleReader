// KWComment -----------------------------------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.nonAccessible.platforms.js
// KWComment -----------------------------------------------------------------------------
// KWComment 
// KWComment PARA QUÉ EXISTE
// KWComment --------------
// KWComment Hay reproductores con botones “solo ícono” o menús de audio/subtítulos con
// KWComment elementos sin texto accesible.
// KWComment 
// KWComment Resultado típico:
// KWComment - el lector de pantalla dice “botón” / “sin nombre”
// KWComment - navegar es un suplicio
// KWComment 
// KWComment QUÉ HACE
// KWComment --------
// KWComment 1) Autolabeling cerca del video:
// KWComment    - busca controles visibles que se superponen con el área del video
// KWComment    - si no tienen nombre accesible, les agrega aria-label / role / tabindex
// KWComment    - nunca pisa labels reales del sitio (solo pisa labels nuestros anteriores)
// KWComment 
// KWComment 2) Menús de audio/subtítulos:
// KWComment    - detecta “menús” o paneles con opciones de audio/subs
// KWComment    - etiqueta ítems visibles (idiomas, CC, etc.)
// KWComment 
// KWComment CUÁNDO CORRE
// KWComment -----------
// KWComment - solo si la extensión está ON
// KWComment - solo si la plataforma declara nonAccessibleFixes = true
// KWComment 
// KWComment IMPORTANTE
// KWComment ----------
// KWComment - NO lee subtítulos
// KWComment - NO toca TRACK/VISUAL
// KWComment - NO toca nuestra UI (overlay/toast/live region)
// KWComment 
// KWComment NOTA DE RENDIMIENTO
// KWComment -------------------
// KWComment QuerySelectorAll gigante cada ~650ms puede ser caro.
// KWComment Por eso:
// KWComment - gate por capabilities
// KWComment - firma (signature) para no relabelar si “no cambió nada”
// KWComment - throttle interno por si el timer viene agresivo
// KWComment -----------------------------------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Agrega nombres y propiedades de teclado a controles que los necesitan.
// KWComment aria-label = nombre anunciado; role = función; tabindex = acceso al foco.
// KWComment ViX tiene su propio adaptador para que dos archivos no cambien lo mismo.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.nonAccessiblePlatforms) return;

  const S = KWSR.state;

  // KWComment Fallback simple si utils todavía no existe por algún motivo.
  const normalize = KWSR.utils?.normalize || (s => String(s || "").replace(/\s+/g, " ").trim());

  // KWComment No tocar nada que sea nuestro (evita auto-etiquetar overlay/toast/live region).
  const OUR_UI_SELECTOR =
    "#kathware-overlay-root," +
    "#kathware-overlay-panel," +
    "#kw-toast," +
    "#kwsr-live-region," +
    "#kathware-live-region";

  // KWComment Throttle: evita escanear demasiado seguido si el timer se dispara rápido.
  const THROTTLE_MS = 350;
  let lastScanAt = 0;

  // KWComment ---------------------------------------------------------------------------
  // KWComment shouldRun()
  // KWComment ---------------------------------------------------------------------------
  function shouldRun() {
    if (!S.extensionActiva) return false;

    const p = KWSR.platforms?.getPlatform?.() || "generic";
    // KWComment ViX tiene un único propietario de etiquetas y semántica. Los dos
    // KWComment adaptadores usaban data-kw-autolabel y se sobrescribían entre sí.
    if (p === "vix" && KWSR.vixPlayerA11y) return false;
    const caps = KWSR.platforms?.platformCapabilities?.(p) || {};
    return !!caps.nonAccessibleFixes;
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment isVisibleEl(el)
  // KWComment ---------------------------------------------------------------------------
  function isVisibleEl(el) {
    try {
      if (!el || !el.getBoundingClientRect) return false;

      const r = el.getBoundingClientRect();
      if (r.width < 14 || r.height < 14) return false;

      const cs = getComputedStyle(el);
      if (!cs) return false;
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      if (Number(cs.opacity || 1) < 0.05) return false;
      if (cs.pointerEvents === "none") return false;

      return true;
    } catch {
      return false;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment intersectsVideo(el, vr)
  // KWComment ---------------------------------------------------------------------------
  // KWComment vr = rect del video.
  // KWComment Intersección por área (evita “casi cerca”).
  function intersectsVideo(el, vr) {
    try {
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(vr.right, r.right) - Math.max(vr.left, r.left));
      const y = Math.max(0, Math.min(vr.bottom, r.bottom) - Math.max(vr.top, r.top));
      return (x * y) > 120; // KWComment umbral para evitar micro solapes
    } catch {
      return false;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment stableElKey(el)
  // KWComment ---------------------------------------------------------------------------
  // KWComment “Huella” del elemento para armar signature del conjunto.
  // KWComment No es único perfecto, pero sirve para detectar cambios.
  function stableElKey(el) {
    try {
      const tag = (el.tagName || "").toLowerCase();
      const tid = el.getAttribute("data-testid") || "";
      const role = el.getAttribute("role") || "";
      const aria = el.getAttribute("aria-label") || "";
      const cls = String(el.className || "").slice(0, 80);
      return `${tag}|${tid}|${role}|${aria}|${cls}`;
    } catch {
      return "bad-el";
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment controlsSignature(els)
  // KWComment ---------------------------------------------------------------------------
  function controlsSignature(els) {
    try {
      const parts = els.slice(0, 120).map(stableElKey);
      return `${els.length}::${parts.join("§")}`;
    } catch {
      return String(els?.length || 0);
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment guessIconOnlyLabel(testId, cls)
  // KWComment ---------------------------------------------------------------------------
  function guessIconOnlyLabel(testId, cls) {
    const blob = normalize(`${testId} ${cls}`).toLowerCase();

    if (testId === "volume-btn" || blob.includes("volume") || blob.includes("mute")) return "Volumen / Silenciar";
    if (testId === "cast-btn" || blob.includes("cast") || blob.includes("chromecast")) return "Transmitir (Cast)";
    if (testId === "full-screen-btn" || blob.includes("full") || blob.includes("screen")) return "Pantalla completa";
    if (testId === "audio-subtitle-btn" || blob.includes("subtitle") || blob.includes("audio")) return "Audio y subtítulos";
    if (testId === "more-emissions-btn" || blob.includes("emission") || blob.includes("episod")) return "Ir a episodios";
    if (testId === "back-btn" || blob.includes("back") || blob.includes("volver")) return "Volver";

    // KWComment Fallbacks típicos
    if (blob.includes("play")) return "Reproducir";
    if (blob.includes("pause")) return "Pausar";
    if (blob.includes("rewind") || blob.includes("backward")) return "Retroceder";
    if (blob.includes("forward") || blob.includes("next")) return "Adelantar";
    if (blob.includes("settings")) return "Configuración";

    return "Control del reproductor";
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment applyA11yLabel(el, label)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Aplica label de manera conservadora:
  // KWComment - si ya hay aria-label real, no tocamos
  // KWComment - si era autolabel nuestro anterior, podemos actualizar
  function applyA11yLabel(el, label) {
    try {
      if (!el) return 0;

      const t = normalize(label);
      if (!t) return 0;

      const prev = el.getAttribute("aria-label") || "";
      const prevAuto = el.getAttribute("data-kw-autolabel") === "1";

      // KWComment Solo seteamos si:
      // KWComment - no hay aria-label, o
      // KWComment - era autogenerado por nosotros y cambió
      const shouldSet = (!prev) || (prevAuto && prev !== t);

      if (shouldSet) {
        el.setAttribute("aria-label", t);
        el.setAttribute("data-kw-autolabel", "1");
      }

      // KWComment Semántica mínima
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      if (!el.getAttribute("role")) el.setAttribute("role", "button");

      return shouldSet ? 1 : 0;
    } catch {
      return 0;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment getControlCandidates()
  // KWComment ---------------------------------------------------------------------------
  // KWComment Nota: [tabindex] trae mucho “ruido”, pero lo filtramos fuerte con:
  // KWComment - visibilidad
  // KWComment - intersección con video
  // KWComment - excluir nuestra UI
  function getControlCandidates() {
    try {
      return Array.from(
        document.querySelectorAll(
          "button," +
          "[role='button']," +
          "[aria-controls]," +
          "[data-testid]," +
          "[tabindex]"
        )
      );
    } catch {
      return [];
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment labelControlsNearVideo()
  // KWComment ---------------------------------------------------------------------------
  function labelControlsNearVideo() {
    if (!shouldRun()) return 0;

    const now = Date.now();
    if (now - lastScanAt < THROTTLE_MS) return 0;
    lastScanAt = now;

    const v = S.currentVideo || KWSR.video?.getMainVideo?.();
    if (!v) return 0;

    let vr;
    try { vr = v.getBoundingClientRect(); } catch { return 0; }
    if (!vr || vr.width < 20 || vr.height < 20) return 0;

    const candidates = getControlCandidates();

    const filtered = candidates.filter(el => {
      try {
        if (!el) return false;
        if (el.closest?.(OUR_UI_SELECTOR)) return false;
        if (!isVisibleEl(el)) return false;
        if (!intersectsVideo(el, vr)) return false;
        return true;
      } catch {
        return false;
      }
    });

    // KWComment Signature para evitar relabel constante
    const sig = controlsSignature(filtered);
    if (sig === S.lastNonAccControlsSig) return 0;
    S.lastNonAccControlsSig = sig;

    let labeled = 0;

    for (const el of filtered) {
      // KWComment Preferimos texto visible si existe
      const txt = normalize(el.innerText || el.textContent || "");

      // KWComment Si no hay texto, inferimos por data-testid / className
      const testId = el.getAttribute("data-testid") || "";
      const cls = String(el.className || "");
      const label = txt || guessIconOnlyLabel(testId, cls);

      labeled += applyA11yLabel(el, label);
    }

    // KWComment Debug suave (no spamear consola)
    if (KWSR.CFG?.debug && labeled !== S.lastNonAccLabeledCount) {
      console.log("[KathWare] nonAccessible fixes:", { labeled, changed: true });
      S.lastNonAccLabeledCount = labeled;
    }

    return labeled;
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment findA11yMenus()
  // KWComment ---------------------------------------------------------------------------
  // KWComment Busca menús/paneles visibles que parecen de Audio/Subtítulos.
  function findA11yMenus() {
    const candidates = Array.from(document.querySelectorAll(
      "[role='menu']," +
      "[role='dialog']," +
      "[role='listbox']," +
      "[class*='menu']," +
      "[class*='Menu']," +
      "[class*='settings']," +
      "[class*='Settings']"
    ));

    return candidates.filter(el => {
      try {
        if (!isVisibleEl(el)) return false;
        if (el.closest?.(OUR_UI_SELECTOR)) return false;

        const t = normalize(el.innerText || el.textContent || "");
        if (!t) return false;

        return /audio|sub|subt[ií]t|idioma|lengua|cc|captions/i.test(t);
      } catch {
        return false;
      }
    });
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment labelMenu(menuEl)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Etiqueta items del menú para que sean navegables.
  // KWComment Usamos WeakMap con “firma” para reprocesar si el menú cambió fuerte.
  let menuSigMap = null;

  function menuSignature(menuEl) {
    try {
      const t = normalize(menuEl.innerText || menuEl.textContent || "");
      return `${t.length}::${t.slice(0, 140).toLowerCase()}`;
    } catch {
      return "menu-err";
    }
  }

  function labelMenu(menuEl) {
    if (!menuEl) return 0;

    if (!menuSigMap) menuSigMap = new WeakMap();

    const sig = menuSignature(menuEl);
    const prevSig = menuSigMap.get(menuEl);

    // KWComment Si el menú ya fue procesado con la misma firma, no repetimos.
    if (prevSig && prevSig === sig) return 0;
    menuSigMap.set(menuEl, sig);

    try {
      if (!menuEl.getAttribute("role")) menuEl.setAttribute("role", "dialog");
      if (!menuEl.getAttribute("aria-label")) menuEl.setAttribute("aria-label", "Audio y subtítulos");
    } catch {}

    const items = Array.from(
      menuEl.querySelectorAll("button,[role='menuitem'],[role='option'],li,[tabindex]")
    ).filter(isVisibleEl);

    let labeled = 0;

    for (const it of items) {
      if (!it || it.closest?.(OUR_UI_SELECTOR)) continue;

      const txt = normalize(it.innerText || it.textContent || "");
      if (!txt) continue;

      labeled += applyA11yLabel(it, txt);
    }

    if (KWSR.CFG?.debug && labeled) {
      console.log("[KathWare] nonAccessible menu:", { labeledItems: labeled });
    }

    return labeled;
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment Menu observer
  // KWComment ---------------------------------------------------------------------------
  function startMenuObserver() {
    if (S.nonAccMenuObserver) return;

    S.nonAccMenuObserver = new MutationObserver(() => {
      if (!shouldRun()) return;

      const menus = findA11yMenus();
      for (const m of menus) labelMenu(m);
    });

    try {
      S.nonAccMenuObserver.observe(document.documentElement, { childList: true, subtree: true });
    } catch {
      // KWComment No es crítico: silencioso.
    }
  }

  function stopMenuObserver() {
    try { S.nonAccMenuObserver?.disconnect?.(); } catch {}
    S.nonAccMenuObserver = null;
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment tick()
  // KWComment ---------------------------------------------------------------------------
  // KWComment Llamado por el timer de adapters del pipeline.
  function tick() {
    if (!shouldRun()) return;

    // KWComment 1) Etiquetado de controles “encima/cerca” del video
    labelControlsNearVideo();

    // KWComment 2) Menús se manejan por observer (mucho más eficiente que scannear siempre)
  }

  // KWComment Export público
  KWSR.nonAccessiblePlatforms = {
    shouldRun,
    isVisibleEl,
    intersectsVideo,
    stableElKey,
    controlsSignature,
    guessIconOnlyLabel,
    applyA11yLabel,

    labelControlsNearVideo,

    findA11yMenus,
    labelMenu,
    startMenuObserver,
    stopMenuObserver,

    tick
  };

  // KWComment ---------------------------------------------------------------------------
  // KWComment Nota de mantenimiento
  // KWComment ---------------------------------------------------------------------------
  // KWComment Este módulo edita DOM de terceros (aria-label/role/tabindex).
  // KWComment Regla de oro:
  // KWComment - ser conservadores
  // KWComment - no tocar labels reales del sitio
  // KWComment - jamás tocar nuestra UI (OUR_UI_SELECTOR)
  // KWComment -----------------------------------------------------------------------------

})();
