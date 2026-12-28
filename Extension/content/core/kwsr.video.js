// KWComment -----------------------------------------------------------------------------
// KWComment KathWare SubtitleReader - kwsr.video.js
// KWComment -----------------------------------------------------------------------------
// KWComment 
// KWComment OBJETIVO
// KWComment --------
// KWComment Este módulo NO lee subtítulos.
// KWComment Solo encuentra y elige el <video> “principal” de la página.
// KWComment 
// KWComment ¿Para qué lo necesitamos?
// KWComment - Para que el motor sepa a qué video engancharse (TRACK).
// KWComment - Para que VISUAL busque subtítulos cerca del reproductor.
// KWComment - Para que el overlay controle play/pause/seek/volumen.
// KWComment 
// KWComment Nota sobre Shadow DOM:
// KWComment - Intentamos entrar en shadowRoot cuando existe.
// KWComment - Si el Shadow DOM es “closed”, no se puede acceder (y está bien).
// KWComment -----------------------------------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Elige qué video de la página vamos a seguir y controlar.
// KWComment Puede haber varios videos: contenido principal, anuncios o vistas previas.
// KWComment Buscá scoreVideo para entender qué señales favorecen a un candidato.
// KWComment 

(() => {
  const KWSR = window.KWSR;
  if (!KWSR || KWSR.video) return;

  // KWComment ---------------------------------------------------------------------------
  // KWComment findVideosRecursively(root, out)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Recorre el DOM (y Shadow DOM accesible) y acumula todos los <video>.
  // KWComment 
  // KWComment Parámetros:
  // KWComment - root: nodo raíz desde el cual buscar (por defecto: document)
  // KWComment - out: Set donde guardamos videos sin duplicados
  // KWComment 
  // KWComment Importante:
  // KWComment - Esto es “best effort”: si algo falla, lo ignoramos para no romper la web.
  // KWComment - Ojo: root.querySelectorAll("*") puede ser pesado en páginas enormes,
  // KWComment   pero lo usamos porque muchas plataformas meten el video en sombras.
  // KWComment ---------------------------------------------------------------------------
  function findVideosRecursively(root = document, out = new Set()) {
    try {
      // KWComment 1) Videos normales dentro del root
      root.querySelectorAll("video").forEach(v => out.add(v));

      // KWComment 2) Intentar atravesar shadowRoot cuando existe
      root.querySelectorAll("*").forEach(el => {
        try {
          if (el && el.shadowRoot) findVideosRecursively(el.shadowRoot, out);
        } catch {
          // KWComment Shadow inaccesible o error -> ignoramos
        }
      });
    } catch {
      // KWComment Si el root no soporta querySelectorAll o algo raro pasa, no rompemos.
    }

    return Array.from(out);
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment isInOurUI(video)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Evita elegir un <video> que esté dentro de nuestra UI (overlay/toast/etc).
  // KWComment 
  // KWComment Hoy no ponemos videos en la UI, pero esta guarda es sana:
  // KWComment - previene futuros bugs
  // KWComment - evita casos raros de embeds o previews internos
  // KWComment ---------------------------------------------------------------------------
  function isInOurUI(v) {
    try {
      return !!v.closest?.(
        "#kathware-overlay-root," +
        "#kathware-overlay-panel," +
        "#kw-toast," +
        "#kwsr-live-region," +
        "#kathware-live-region"
      );
    } catch {
      return false;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment isInsideViewport(rect)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Devuelve true si el rect NO está completamente fuera de pantalla.
  // KWComment 
  // KWComment Nota:
  // KWComment - No exigimos que esté totalmente visible.
  // KWComment - Solo descartamos casos “obvios” (completamente afuera).
  // KWComment ---------------------------------------------------------------------------
  function isInsideViewport(r) {
    try {
      const vw = window.innerWidth || 0;
      const vh = window.innerHeight || 0;

      // KWComment Si no sabemos tamaño de ventana, no bloqueamos.
      if (!vw || !vh) return true;

      const completelyLeft  = r.right < 0;
      const completelyRight = r.left > vw;
      const completelyAbove = r.bottom < 0;
      const completelyBelow = r.top > vh;

      return !(completelyLeft || completelyRight || completelyAbove || completelyBelow);
    } catch {
      return true;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment isVisibleVideo(video)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Decide si un <video> “parece candidato real”.
  // KWComment 
  // KWComment Criterios:
  // KWComment 1) No está dentro de nuestra UI.
  // KWComment 2) Tiene tamaño mínimo (evita thumbnails o previews mini).
  // KWComment 3) No está completamente fuera del viewport.
  // KWComment 4) No está oculto por CSS (display/visibility/opacity).
  // KWComment 
  // KWComment Importante:
  // KWComment - Esto es heurístico. Si falla algo, preferimos “no romper”.
  // KWComment ---------------------------------------------------------------------------
  function isVisibleVideo(v) {
    try {
      if (!v || !v.getBoundingClientRect) return false;
      if (isInOurUI(v)) return false;

      const r = v.getBoundingClientRect();
      const w = Math.max(0, r.width || 0);
      const h = Math.max(0, r.height || 0);

      // KWComment Evita elegir previews muy chiquitos
      if (w < 80 || h < 80) return false;

      // KWComment Evita videos totalmente fuera de pantalla
      if (!isInsideViewport(r)) return false;

      const cs = getComputedStyle(v);
      if (cs.display === "none") return false;
      if (cs.visibility === "hidden") return false;
      if (Number(cs.opacity || 1) < 0.05) return false;

      return true;
    } catch {
      // KWComment Si algo falla, no tiramos abajo el sistema.
      // KWComment Preferimos “asumir visible” antes que bloquear.
      return true;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment areaOf(video)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Área aproximada del video (ancho x alto).
  // KWComment Se usa para puntuar candidatos: más grande => más probable principal.
  // KWComment ---------------------------------------------------------------------------
  function areaOf(v) {
    try {
      const r = v.getBoundingClientRect();
      const w = Math.max(0, r.width || 0);
      const h = Math.max(0, r.height || 0);
      return w * h;
    } catch {
      return 0;
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment scoreVideo(video)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Le asigna un “puntaje” al video candidato.
  // KWComment 
  // KWComment Heurística:
  // KWComment - Tamaño grande suma.
  // KWComment - readyState alto suma (está cargado).
  // KWComment - Tener src/currentSrc suma (hay contenido real).
  // KWComment - Si está reproduciendo, suma mucho (casi seguro es el principal).
  // KWComment - currentTime > 0 suma (hubo playback real).
  // KWComment - Si no está muteado, suma un poquito.
  // KWComment 
  // KWComment Penalización:
  // KWComment - networkState = NO_SOURCE resta (video roto o sin fuente).
  // KWComment ---------------------------------------------------------------------------
  function scoreVideo(v) {
    let score = areaOf(v);

    try {
      const rs = Number(v.readyState || 0); // KWComment 0..4
      score += rs * 5000;

      const src = (v.currentSrc || v.src || "");
      if (src) score += 25000;

      if (v.paused === false && v.ended === false) score += 50000;

      const ct = Number(v.currentTime || 0);
      if (ct > 0) score += 20000;

      if (v.muted === false) score += 1500;
    } catch {
      // KWComment Ignoramos errores de propiedades del video
    }

    try {
      // KWComment NETWORK_NO_SOURCE suele ser 3
      if ((v.networkState || 0) === 3) score -= 10000;
    } catch {
      // KWComment Ignorar
    }

    return score;
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment pickBestVideo(videos)
  // KWComment ---------------------------------------------------------------------------
  // KWComment - Filtra candidatos visibles.
  // KWComment - Si no hay visibles, usa el primero de la lista (fallback).
  // KWComment - Si hay visibles, elige el de mayor score.
  // KWComment ---------------------------------------------------------------------------
  function pickBestVideo(videos) {
    const list = (videos || []).filter(isVisibleVideo);

    // KWComment Fallback: si no hay visibles, devolvemos el primero encontrado (si existe)
    if (!list.length) return (videos && videos[0]) || null;

    try {
      const best = list
        .map(v => ({ v, score: scoreVideo(v) }))
        .sort((a, b) => b.score - a.score)[0];

      return best?.v || list[0];
    } catch {
      return list[0];
    }
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment getMainVideo()
  // KWComment ---------------------------------------------------------------------------
  // KWComment Punto de entrada principal para el resto del engine.
  // KWComment ---------------------------------------------------------------------------
  function getMainVideo() {
    const vids = findVideosRecursively();
    return pickBestVideo(vids);
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment getVideosDebug(limit)
  // KWComment ---------------------------------------------------------------------------
  // KWComment Helper de depuración:
  // KWComment Devuelve info de los primeros N videos detectados.
  // KWComment 
  // KWComment Útil cuando:
  // KWComment - una plataforma tiene previews
  // KWComment - hay más de un reproductor en la página
  // KWComment - el “principal” no se elige bien
  // KWComment ---------------------------------------------------------------------------
  function getVideosDebug(limit = 6) {
    const vids = findVideosRecursively();

    return vids.slice(0, limit).map(v => {
      const r = v.getBoundingClientRect?.() || { width: 0, height: 0, top: 0, left: 0 };

      return {
        area: Math.round(Math.max(0, r.width) * Math.max(0, r.height)),
        inViewport: isInsideViewport(r),

        paused: !!v.paused,
        ended: !!v.ended,
        readyState: v.readyState,

        currentTime: Number(v.currentTime || 0),
        currentSrc: (v.currentSrc || v.src || "").slice(0, 80),

        ignoredByOurUI: isInOurUI(v)
      };
    });
  }

  // KWComment ---------------------------------------------------------------------------
  // KWComment Export público del módulo
  // KWComment ---------------------------------------------------------------------------
  KWSR.video = {
    findVideosRecursively,
    pickBestVideo,
    getMainVideo,
    getVideosDebug
  };

  // KWComment ---------------------------------------------------------------------------
  // KWComment Notas rápidas
  // KWComment ---------------------------------------------------------------------------
  // KWComment - Filtramos videos dentro de la UI de KathWare (guardia sana).
  // KWComment - Filtramos videos totalmente fuera del viewport (previews invisibles).
  // KWComment - Elegimos por score (tamaño + reproducción + carga + src + tiempo).
  // KWComment ----------------------------------------------------------------------------
})();