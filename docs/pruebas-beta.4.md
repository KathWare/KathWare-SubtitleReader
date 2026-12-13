# SubtitleReader 3.1.0-beta.4 — comandos y avisos

## Cambios

- Alt+Shift+M recorre las fuentes: Automático, Pista del video, Texto del reproductor, OCR local e IA.
- El comando figura en chrome://extensions/shortcuts y se puede reasignar.
- El panel y el comando guardan la misma opción de fuente.
- Al activar o desactivar se anuncian el estado, la salida elegida (lector de pantalla, sintetizador del sistema o desactivada) y la fuente seleccionada.
- La activación espera la carga de los ajustes guardados.
- Los avisos de la extensión usan una región independiente con role="alert", aria-live="assertive" y aria-atomic="true". La cola de subtítulos sigue siendo polite.
- El apagado finaliza la lectura antes de anunciar el estado. Los avisos ya no pasan por la cola de subtítulos, que podía cancelarlos.
- Los avisos acompañan al contenedor de pantalla completa, sin mover el foco.
- Un intervalo de 450 ms por acción evita ejecutar dos veces una pulsación recibida por Chrome y por el respaldo de teclado. Las repeticiones por mantener la tecla pulsada se ignoran.

## Validación

22 pruebas automatizadas aprobadas: comandos, persistencia de fuente, combinaciones de salida y fuente, activación antes de cargar ajustes, apagado, anuncios repetidos, pantalla completa y regresiones de la región de subtítulos y del enrutamiento OCR/IA.

No se acredita con estas pruebas el habla real de NVDA ni una lectura garantizada por todos los navegadores. role="alert" solicita un anuncio prioritario; la entrega final depende del navegador, del lector y de su configuración.

## Prueba manual pendiente

1. Recargar la extensión y la pestaña del video.
2. Comprobar Alt+Shift+M y una reasignación en los atajos de Chrome.
3. Probar activación y apagado con lector, voz del sistema y salida desactivada.
4. Repetir en pantalla completa y tras reiniciar el navegador.
5. Cambiar fuente desde el panel y confirmar que el comando sigue desde esa elección.
6. Probar OCR e IA en sus plataformas reales, incluida la configuración sin API key o con errores de reconocimiento.

No publicado en tiendas. La rama estable y la beta.3 se conservan.
