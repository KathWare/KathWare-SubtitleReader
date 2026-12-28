// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.track.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment QUÉ HACE ESTE MÓDULO
// KWComment -------------------
// KWComment Implementa la fuente TRACK.
// KWComment 
// KWComment TRACK significa:
// KWComment - Leer subtítulos desde las pistas del video (<video>.textTracks).
// KWComment - Usar cues (fragmentos con tiempo de inicio, fin y texto).
// KWComment 
// KWComment Este módulo NO decide cuándo usar TRACK.
// KWComment Eso lo decide el pipeline.
// KWComment Acá solo nos encargamos de:
// KWComment - elegir una pista válida
// KWComment - leer sus cues
// KWComment - evitar lecturas duplicadas
// KWComment 
// KWComment IDEA GENERAL (en criollo)
// KWComment ------------------------
// KWComment 1) El video puede tener varias pistas (idiomas, CC, etc).
// KWComment 2) Elegimos la mejor pista disponible.
// KWComment 3) Escuchamos cambios con oncuechange.
// KWComment 4) Usamos polling como respaldo (por si el evento falla).
// KWComment 5) Aplicamos dedupe fuerte para no leer dos veces lo mismo.
// KWComment 
// KWComment PROBLEMA REAL QUE RESUELVE
// KWComment --------------------------
// KWComment - Muchas plataformas disparan eventos duplicados.
// KWComment - O tienen pistas “fantasma” (existen pero no traen texto).
// KWComment - O el evento falla y solo el polling ve el cambio.
// KWComment 
// KWComment Este archivo existe para que eso NO se note.
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Obtiene el texto de las pistas de subtítulos que expone el video.
// KWComment Un cue es un fragmento de subtítulo con texto, inicio y final.
// KWComment Buscá readActiveCues para obtener lo que corresponde al momento actual.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.track) return;

  const S = KWSR.state;
  const CFG = KWSR.CFG;
  const { normalize, clamp } = KWSR.utils;

  // KWComment --------------------------------------------------
  // KWComment normKey()
  // KWComment --------------------------------------------------
  // KWComment Normalización fuerte para comparación de texto.
  // KWComment 
  // KWComment IMPORTANTE:
  // KWComment - Esto NO es lo que se lee en voz.
  // KWComment - Es solo para generar claves estables de dedupe.
  // KWComment --------------------------------------------------
  function normKey(s) {
    return String(s ?? "")
      .replace(/\u00A0/g, " ")               // KWComment NBSP -> espacio normal
      .replace(/[\u200B-\u200D\uFEFF]/g, "") // KWComment caracteres invisibles
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  // KWComment --------------------------------------------------
  // KWComment readActiveCues()
  // KWComment --------------------------------------------------
  // KWComment Lee el texto de los cues activos AHORA.
  // KWComment 
  // KWComment Si hay más de un cue activo (dos líneas):
  // KWComment - los unimos con " / "
  // KWComment - evitamos usar coma (puede ser parte del diálogo)
  // KWComment --------------------------------------------------
  function readActiveCues(track) {
    try {
      const active = track?.activeCues ? Array.from(track.activeCues) : [];
      const joined = active.map(c => c.text || "").join(" / ");
      return normalize(joined);
    } catch {
      return "";
    }
  }

  // KWComment --------------------------------------------------
  // KWComment activeCuesKey()
  // KWComment --------------------------------------------------
  // KWComment Clave estable para dedupe de TRACK.
  // KWComment 
  // KWComment Incluye:
  // KWComment - startTime y endTime (redondeados)
  // KWComment - texto normalizado fuerte
  // KWComment 
  // KWComment Así evitamos re-lecturas por:
  // KWComment - espacios
  // KWComment - reordenamientos
  // KWComment - eventos duplicados
  // KWComment --------------------------------------------------
  function activeCuesKey(track) {
    try {
      const active = track?.activeCues ? Array.from(track.activeCues) : [];
      if (!active.length) return "";

      const parts = active.map(c => {
        const st = Number.isFinite(c?.startTime) ? c.startTime.toFixed(3) : "s?";
        const et = Number.isFinite(c?.endTime) ? c.endTime.toFixed(3) : "e?";
        const tx = normKey(c?.text || "");
        return `${st}-${et}:${tx}`;
      });

      // KWComment Orden estable por seguridad
      parts.sort();
      return parts.join("||");
    } catch {
      return "";
    }
  }

  // KWComment --------------------------------------------------
  // KWComment hasCues()
  // KWComment --------------------------------------------------
  // KWComment Algunas pistas ya tienen cues cargados
  // KWComment aunque todavía no haya activeCues.
  // KWComment --------------------------------------------------
  function hasCues(track) {
    try {
      return (track?.cues?.length || 0) > 0;
    } catch {
      return false;
    }
  }

  // KWComment --------------------------------------------------
  // KWComment trackSeemsUsable()
  // KWComment --------------------------------------------------
  // KWComment Decide si una pista parece “real” y usable.
  // KWComment 
  // KWComment Heurística:
  // KWComment 1) Si hay texto activo ahora -> sí
  // KWComment 2) Si hay cues cargados -> probablemente sí
  // KWComment 3) Si no hay nada -> probablemente pista fantasma
  // KWComment 
  // KWComment Además:
  // KWComment - intentamos poner el track en "hidden"
  // KWComment   porque algunos sitios con "disabled" no exponen cues.
  // KWComment --------------------------------------------------
  function trackSeemsUsable(track) {
    if (!track) return false;

    try {
      if (track.mode === "disabled") track.mode = "hidden";
    } catch {}

    if (readActiveCues(track)) return true;
    if (hasCues(track)) return true;

    return false;
  }

  // KWComment --------------------------------------------------
  // KWComment videoHasUsableTracks()
  // KWComment --------------------------------------------------
  // KWComment Usado por el pipeline en modo AUTO.
  // KWComment Sirve para decidir si conviene TRACK o VISUAL.
  // KWComment --------------------------------------------------
  function videoHasUsableTracks(video) {
    const list = Array.from(video?.textTracks || []);
    return list.some(trackSeemsUsable);
  }

  // KWComment --------------------------------------------------
  // KWComment scoreTrack()
  // KWComment --------------------------------------------------
  // KWComment Puntaje heurístico para elegir la mejor pista.
  // KWComment Más puntaje = más probable que sea la correcta.
  // KWComment --------------------------------------------------
  function scoreTrack(t) {
    let s = 0;

    const mode = (t?.mode || "").toLowerCase();
    if (mode === "showing") s += 50;
    else if (mode === "hidden") s += 30;

    if (hasCues(t)) s += 20;

    if (t?.label || t?.language) s += 5;

    if (readActiveCues(t)) s += 100;

    return s;
  }

  // KWComment --------------------------------------------------
  // KWComment pickBestTrack()
  // KWComment --------------------------------------------------
  // KWComment Orden de prioridad:
  // KWComment 1) trackIndexGlobal (si es válido y usable)
  // KWComment 2) pista usable con mayor score
  // KWComment --------------------------------------------------
  function pickBestTrack(video) {
    const list = Array.from(video?.textTracks || []);
    if (!list.length) return null;

    const idx = clamp(S.trackIndexGlobal, 0, list.length - 1);
    const byIdx = list[idx];
    if (byIdx && trackSeemsUsable(byIdx)) return byIdx;

    const usable = list.filter(trackSeemsUsable);
    if (!usable.length) return null;

    usable.sort((a, b) => scoreTrack(b) - scoreTrack(a));
    return usable[0] || null;
  }

  // KWComment --------------------------------------------------
  // KWComment shouldEmitTrackKey()
  // KWComment --------------------------------------------------
  // KWComment Dedupe principal de TRACK.
  // KWComment 
  // KWComment Problema típico:
  // KWComment - oncuechange dispara
  // KWComment - poll también ve el mismo cue
  // KWComment 
  // KWComment Solución:
  // KWComment - bloqueamos repeticiones inmediatas
  // KWComment - y bloqueamos repetir la misma key exacta
  // KWComment --------------------------------------------------
  function shouldEmitTrackKey(key) {
    if (!key) return false;

    const now = Date.now();
    const dt = now - (S.lastTrackAt || 0);
    const echoMs = (CFG.trackEchoMs ?? 350);

    if (key === S.lastTrackKey && dt < echoMs) return false;
    if (key === S.lastTrackKey) return false;

    S.lastTrackKey = key;
    S.lastTrackAt = now;
    return true;
  }

  // KWComment --------------------------------------------------
  // KWComment attachTrack()
  // KWComment --------------------------------------------------
  // KWComment Engancha oncuechange al track elegido.
  // KWComment También intenta una lectura inicial si ya hay texto activo.
  // KWComment --------------------------------------------------
  function attachTrack(track) {
    if (!track) return;

    try { if (track.mode === "disabled") track.mode = "hidden"; } catch {}
    try { track.oncuechange = null; } catch {}

    track.oncuechange = () => {
      if (!KWSR.voice?.shouldReadNow?.()) return;
      if (S.effectiveFuente !== "track") return;

      const key = activeCuesKey(track);
      if (!shouldEmitTrackKey(key)) return;

      const txt = readActiveCues(track);
      if (!txt || txt === S.lastTrackSeen) return;

      S.lastTrackSeen = txt;
      KWSR.voice?.leerTextoAccesible?.(txt);
    };

    // KWComment Lectura inicial (si hay cue activo al enganchar)
    const initKey = activeCuesKey(track);
    if (initKey && shouldEmitTrackKey(initKey)) {
      const initial = readActiveCues(track);
      if (initial && initial !== S.lastTrackSeen) {
        S.lastTrackSeen = initial;
        KWSR.voice?.leerTextoAccesible?.(initial);
      }
    }
  }

  // KWComment --------------------------------------------------
  // KWComment startTrack()
  // KWComment --------------------------------------------------
  // KWComment Activa TRACK como fuente efectiva.
  // KWComment --------------------------------------------------
  function startTrack() {
    const v = S.currentVideo;
    if (!v?.textTracks?.length) {
      S.currentTrack = null;
      KWSR.overlay?.updateOverlayStatus?.();
      return false;
    }

    const best = pickBestTrack(v);
    if (!best || !trackSeemsUsable(best)) {
      S.currentTrack = null;
      KWSR.overlay?.updateOverlayStatus?.();
      return false;
    }

    if (best !== S.currentTrack) {
      S.currentTrack = best;
      attachTrack(best);

      KWSR.overlay?.updateOverlayTracksList?.();
      KWSR.overlay?.updateOverlayStatus?.();

      KWSR.log?.("TRACK activo:", {
        label: best.label,
        lang: best.language,
        mode: best.mode,
        cues: best.cues?.length ?? 0
      });
    }

    return true;
  }

  // KWComment --------------------------------------------------
  // KWComment pollTrackTick()
  // KWComment --------------------------------------------------
  // KWComment Fallback por timer.
  // KWComment Sirve cuando oncuechange no es confiable.
  // KWComment --------------------------------------------------
  function pollTrackTick() {
    if (!KWSR.voice?.shouldReadNow?.()) return;
    if (S.effectiveFuente !== "track") return;
    if (!S.currentTrack) return;

    const key = activeCuesKey(S.currentTrack);
    if (!shouldEmitTrackKey(key)) return;

    const txt = readActiveCues(S.currentTrack);
    if (!txt || txt === S.lastTrackSeen) return;

    S.lastTrackSeen = txt;
    KWSR.voice?.leerTextoAccesible?.(txt);
  }

  // KWComment --------------------------------------------------
  // KWComment EXPORT
  // KWComment --------------------------------------------------
  KWSR.track = {
    readActiveCues,
    trackSeemsUsable,
    videoHasUsableTracks,
    pickBestTrack,
    attachTrack,
    startTrack,
    pollTrackTick
  };

})();