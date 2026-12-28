# Auditoría de comentarios KWComment — 28/12/2026

Se aplica la norma definitiva de KathWare a los comentarios ordinarios del código fuente propio de la rama `3.1.0-beta`. No es una nueva versión funcional ni una publicación en tiendas o en WordPress.

- Archivos fuente examinados: 71 (js: 29, css: 2, html: 4, py: 4, cjs: 32).
- Archivos fuente modificados: 71.
- Comentarios normalizados: 1824.
- Comentarios nuevos de navegación y propósito: 15.
- ZIP sincronizados desde fuentes: 0.
- HTML generado reconstruido a partir de su generador, con reproducción previa del artefacto original: 1.

## Validación

Comparación del contenido no comentado antes/después, de los árboles sintácticos de JavaScript (incluidos scripts HTML) y Python, de los datos YAML y de la secuencia léxica PHP/CSS. Las anotaciones nuevas también se comprobaron mediante reversión exacta, comparación de AST y/o datos y revisión léxica según lenguaje. Donde se reconstruyeron ZIP, se verificó la integridad de cada entrada y la correspondencia exacta con las fuentes actualizadas. No se cambiaron manifiestos, versiones o lógica del producto. El runtime PHP no estaba disponible en el entorno local: las comprobaciones PHP de sintaxis y ejecución corresponden a CI y pruebas posteriores; la comparación léxica no equivale a ejecutar PHP.

## Excepciones técnicas conservadas

- comentario consumido por build_player.py: 1
- shebang/license: 3
- marcador de compilación: 3

Los comentarios de bloques WordPress son instrucciones del motor Gutenberg, no comentarios explicativos; no se prefijan. Las cabeceras oficiales se conservan íntegras. Los archivos de terceros, datos JSON, licencias, material histórico y binarios externos no se modifican directamente. Los archivos generados entregables se reconstruyen solo si la generación previa coincide byte a byte con el original.

Rutas excluidas del procesamiento directo (incluye salidas regeneradas cuando corresponde):
- `Extension/vendor/tesseract/core/tesseract-core-lstm.wasm.js`
- `Extension/vendor/tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js`
- `Extension/vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js`
- `Extension/vendor/tesseract/tesseract.min.js`
- `Extension/vendor/tesseract/worker.min.js`
- `web/kathware-player-local.html`

La regla rige todas las modificaciones futuras; buscar `KWComment` permite recorrer comentarios entre lenguajes distintos.
