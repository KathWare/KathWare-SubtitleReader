// KWComment ----------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.utils.js
// KWComment ----------------------------------------------------
// KWComment 
// KWComment QUÉ ES ESTE ARCHIVO
// KWComment -------------------
// KWComment Un “cajón de herramientas” chico y sin drama.
// KWComment Tiene utilidades simples que se usan en varios módulos.
// KWComment 
// KWComment POR QUÉ EXISTE
// KWComment --------------
// KWComment Porque hay tareas repetidas en toda la extensión, por ejemplo:
// KWComment - normalizar texto (espacios raros, saltos de línea, etc.)
// KWComment - limitar números a un rango (volumen, índice de track, seek)
// KWComment - detectar si el usuario está escribiendo (para no robar teclas)
// KWComment 
// KWComment REGLA DE ORO
// KWComment ------------
// KWComment - Helpers chiquitos.
// KWComment - Sin dependencias de plataforma.
// KWComment - Sin efectos colaterales raros.
// KWComment ----------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Reúne pequeñas operaciones que necesitan varios archivos.
// KWComment Normalizar texto significa uniformar espacios para poder compararlo.
// KWComment Limitar un número evita, por ejemplo, pedir un volumen mayor al permitido.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.utils) return;

  KWSR.utils = {
    // KWComment ------------------------------------------------
    // KWComment normalize(text)
    // KWComment ------------------------------------------------
    // KWComment Limpia texto para:
    // KWComment - lectura en voz
    // KWComment - comparación/dedupe
    // KWComment 
    // KWComment Qué hace:
    // KWComment - NBSP -> espacio normal
    // KWComment - elimina “tags” si se colaron como texto (raro, pero pasa)
    // KWComment - colapsa espacios / tabs / saltos de línea
    // KWComment - trim (quita espacios al inicio y al final)
    // KWComment 
    // KWComment Qué NO hace:
    // KWComment - no traduce
    // KWComment - no corrige gramática
    // KWComment - no divide frases
    // KWComment ------------------------------------------------
    normalize(s) {
      return String(s ?? "")
        .replace(/\u00A0/g, " ")    // KWComment NBSP -> espacio normal
        .replace(/<[^>]+>/g, "")   // KWComment si aparecen tags como texto, los saca
        .replace(/\s+/g, " ")      // KWComment colapsa whitespace múltiple
        .trim();
    },

    // KWComment ------------------------------------------------
    // KWComment clamp(n, min, max)
    // KWComment ------------------------------------------------
    // KWComment “Encierra” un número dentro de un rango:
    // KWComment - clamp(2, 0, 1) => 1
    // KWComment - clamp(-1, 0, 1) => 0
    // KWComment 
    // KWComment Se usa para:
    // KWComment - volumen (0..1)
    // KWComment - índices (0..N-1)
    // KWComment - tiempos (0..duración)
    // KWComment 
    // KWComment Nota:
    // KWComment - Si n no es un número (NaN), usamos min como fallback seguro.
    // KWComment ------------------------------------------------
    clamp(n, min, max) {
      const nn = Number(n);
      if (!Number.isFinite(nn)) return min;
      return Math.min(max, Math.max(min, nn));
    },

    // KWComment ------------------------------------------------
    // KWComment isTyping()
    // KWComment ------------------------------------------------
    // KWComment Devuelve true si el foco está en algo “editable”,
    // KWComment o sea, donde el usuario podría estar escribiendo.
    // KWComment 
    // KWComment Importante:
    // KWComment - Si el usuario está escribiendo, NO interceptamos hotkeys.
    // KWComment 
    // KWComment Detecta:
    // KWComment - input / textarea / select
    // KWComment - contenteditable (divs editables tipo chats)
    // KWComment ------------------------------------------------
    isTyping() {
      const ae = document.activeElement;
      if (!ae) return false;

      const tag = (ae.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (ae.isContentEditable) return true;

      return false;
    }
  };

  // KWComment ------------------------------------------------
  // KWComment Nota de mantenimiento
  // KWComment ------------------------------------------------
  // KWComment Este módulo:
  // KWComment - NO depende de plataforma
  // KWComment - debería ser puro (sin tocar DOM “grande” ni crear timers)
  // KWComment 
  // KWComment Si agregás helpers nuevos:
  // KWComment - que sean chiquitos
  // KWComment - que sean previsibles
  // KWComment - que no sorprendan (sin side-effects)
  // KWComment ------------------------------------------------
})();