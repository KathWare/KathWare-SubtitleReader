// KWComment El worker de Chromium importa los servicios compartidos; Firefox los carga desde el manifest generado.
if (typeof importScripts === "function") importScripts("../shared/kwsr.recognition.js", "recognition.js");
// KWComment -----------------------------------------------------------------------------
// KWComment KathWare SubtitleReader - background.js (Manifest V3)
// KWComment -----------------------------------------------------------------------------
// KWComment 
// KWComment ¿Qué hace este archivo?
// KWComment - Vive en el "service worker" de la extensión (no en la página).
// KWComment - Recibe mensajes desde los content scripts y guarda logs en storage.
// KWComment - Maneja el comando global (atajo configurado en manifest.json).
// KWComment 
// KWComment Importante sobre MV3:
// KWComment - El service worker NO está siempre vivo. Chrome lo "duerme" y lo "despierta".
// KWComment - Por eso: no dependemos de variables en memoria para cosas importantes.
// KWComment - Los logs se guardan en chrome.storage.local.
// KWComment 
// KWComment Nota sobre "return true" en onMessage:
// KWComment - SOLO se devuelve true si vamos a responder de forma asíncrona.
// KWComment - Si devolvés true y nunca llamás a sendResponse, Chrome se queja con:
// KWComment   “A listener indicated an asynchronous response by returning true,
// KWComment    but the message channel closed before a response was received”
// KWComment -----------------------------------------------------------------------------

// KWComment PARA UBICARTE
// KWComment Recibe órdenes del navegador y las comunica a la pestaña.
// KWComment service worker = tarea de fondo que el navegador puede suspender.
// KWComment Buscá pushLog para los registros y onCommand para el atajo global.
// KWComment 

const LOG_KEY = "kathLogs"; // KWComment Clave donde guardamos los logs en storage.local
const MAX_LOGS = 400;      // KWComment Límite para no crecer infinito (rendimiento + privacidad)

// KWComment -----------------------------------------------------------------------------
// KWComment pushLog(entry, cb)
// KWComment -----------------------------------------------------------------------------
// KWComment Guarda un evento de log en chrome.storage.local[LOG_KEY].
// KWComment 
// KWComment - entry: objeto con los datos del log (timestamp, nivel, mensaje, etc.)
// KWComment - cb: callback opcional al terminar de guardar
// KWComment 
// KWComment Por qué así:
// KWComment - storage.local es persistente (sobrevive reinicios).
// KWComment - recortamos a MAX_LOGS para no inflar storage.
// KWComment -----------------------------------------------------------------------------
function pushLog(entry, cb) {
  try {
    chrome.storage.local.get([LOG_KEY], (data) => {
      const arr = Array.isArray(data?.[LOG_KEY]) ? data[LOG_KEY] : [];

      arr.push(entry);

      // KWComment Recortamos: nos quedamos con los últimos MAX_LOGS
      if (arr.length > MAX_LOGS) {
        arr.splice(0, arr.length - MAX_LOGS);
      }

      chrome.storage.local.set({ [LOG_KEY]: arr }, () => {
        // KWComment runtime.lastError puede existir si el SW se interrumpe o hay problemas de storage.
        // KWComment No rompemos flujo: esto es logging, no lógica crítica.
        void chrome.runtime.lastError;
        try { cb && cb(); } catch {}
      });
    });
  } catch (e) {
    console.warn("[KathWare] pushLog error:", e);
    try { cb && cb(); } catch {}
  }
}

// KWComment -----------------------------------------------------------------------------
// KWComment onInstalled
// KWComment -----------------------------------------------------------------------------
// KWComment Se ejecuta cuando se instala o actualiza la extensión.
// KWComment Lo usamos para log de instalación (diagnóstico básico).
// KWComment -----------------------------------------------------------------------------
chrome.runtime.onInstalled.addListener(() => {
  console.log("[KathWare] SubtitleReader instalado/actualizado.");
});

// KWComment -----------------------------------------------------------------------------
// KWComment commands.onCommand
// KWComment -----------------------------------------------------------------------------
// KWComment Recibe comandos globales definidos en manifest.json.
// KWComment En nuestro caso: toggle_kathware_subtitlereader
// KWComment 
// KWComment Qué hace:
// KWComment - Busca la pestaña activa.
// KWComment - Envía un mensaje al content script para alternar ON/OFF.
// KWComment 
// KWComment Nota:
// KWComment - Esto NO ejecuta lógica de lectura de subtítulos.
// KWComment - Solo "toca el timbre" al content script de esa pestaña.
// KWComment -----------------------------------------------------------------------------
if (chrome.commands?.onCommand) {
  chrome.commands.onCommand.addListener((command) => {
    const actions = {
      toggle_kathware_subtitlereader: "toggleExtension",
      cycle_subtitle_source: "cycleSubtitleSource"
    };
    if (!actions[command]) return;

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) return;

      chrome.tabs.sendMessage(tabId, { action: actions[command] }, { frameId: 0 }, () => {
        // KWComment Si la pestaña no tiene content script (o no es una URL válida), Chrome tira error.
        // KWComment Lo ignoramos para no ensuciar la consola del usuario.
        void chrome.runtime.lastError;
      });
    });
  });
}

// KWComment -----------------------------------------------------------------------------
// KWComment runtime.onMessage
// KWComment -----------------------------------------------------------------------------
// KWComment Recibe mensajes desde:
// KWComment - content scripts (cuando quieren guardar logs)
// KWComment - (posiblemente) popup u otros componentes
// KWComment 
// KWComment Caso principal:
// KWComment - action === "logEvent": guardar un log en storage.local
// KWComment 
// KWComment Regla de oro:
// KWComment - Solo return true si respondemos luego (async).
// KWComment -----------------------------------------------------------------------------
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  let responded = false;

  const safeRespond = (payload) => {
    if (responded) return;
    responded = true;
    try { sendResponse?.(payload); } catch {}
  };

  // KWComment Safety timeout:
  // KWComment MV3 puede dormir el SW / cortar ciclos. Preferimos responder “ok”
  // KWComment antes que dejar el canal colgado y generar warnings.
  let safetyTimer = null;
  const armSafety = () => {
    try {
      safetyTimer = setTimeout(() => safeRespond({ status: "ok", note: "safety-timeout" }), 1500);
    } catch {}
  };
  const clearSafety = () => {
    try { if (safetyTimer) clearTimeout(safetyTimer); } catch {}
    safetyTimer = null;
  };

  try {
    // KWComment 1) Guardar logs enviados por content scripts
    if (request?.action === "logEvent") {
      const entry = {
        ts: new Date().toISOString(),
        tabId: sender?.tab?.id ?? null,
        tabUrl: sender?.tab?.url || "",
        // KWComment payload contiene: level, msg, platform, version, etc.
        ...(request.payload || {})
      };

      // KWComment Respondemos ASYNC cuando storage terminó.
      armSafety();

      pushLog(entry, () => {
        clearSafety();
        safeRespond({ status: "ok" });
      });

      return true; // KWComment ✅ canal abierto: respuesta async
    }

    // KWComment 2) Mensajes no reconocidos: respondemos sync sin romper
    return false;

  } catch (e) {
    console.warn("[KathWare] background error:", e);
    clearSafety();
    safeRespond({ status: "error", error: String(e?.message || e) });
    return false;
  }
});