# Internacionalización de SubtitleReader

Decisión 18/12/2026: incorporar i18n en una versión futura, no alterar 3.0.0 estable ni mezclarla con la entrega Edge. Registrar en 3.1.0-beta como backlog, sin comprometer fechas.

- Usar `_locales/es/messages.json` y `_locales/en/messages.json`, `default_locale: "es"` en el manifiesto y `browser.i18n` / `chrome.i18n` mediante adaptador. Identificadores semánticos estables y placeholders nombrados; fallback a español.
- Inventariar popup, ajustes OCR/IA, nombres/descripciones de comandos y permisos, mensajes hablados, errores, ARIA, títulos, ayuda y reporte de problemas. Evitar interpolación HTML no segura.
- Diferenciar idioma de interfaz, idioma del subtítulo y voz TTS elegida: no cambiar voz ni traducir subtítulos automáticamente por el locale. Ajuste accesible de idioma si se requiere; inicialmente idioma del navegador.
- Añadir pruebas de claves faltantes, placeholders y fallback al empaquetado Chromium/Firefox; comprobar NVDA en español e inglés y que mensajes dinámicos se anuncien una sola vez. Actualizar documentación de tiendas y capturas.
- Media Core comparte claves/contratos para reconocimiento/voz entre Player y SubtitleReader; cada producto puede tener traducciones de su interfaz independiente.

No implementado aún.
