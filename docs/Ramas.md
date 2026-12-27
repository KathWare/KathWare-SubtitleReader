# Ramas de SubtitleReader

Revisión del 15/12/2026.

| Línea | Uso |
|---|---|
| main | Versión estable 3.0.0 |
| 3.1.0-beta | Desarrollo activo; se concentra en beta.4 |
| 2.2.0-beta | Antecedente ya incorporado a la estable; 24 commits detrás de main al comenzar la revisión |
| 3.0.0-beta | Experimento anterior con cambios divergentes: 10 commits propios y 5 detrás de main al comenzar |
| codex/prepare-3.1.0-beta.3-20261211 | Preparación beta.3, incluida en beta.4 |
| codex/subtitle-source-alerts-beta4 | Preparación beta.4, integrada en la línea 3.1.0-beta |

Las ramas de preparación y las anteriores se conservan como antecedentes. Las nuevas revisiones de la beta se hacen sobre 3.1.0-beta. Los cambios divergentes de 3.0.0-beta requieren revisión antes de descartarlos. La integración en beta no publica una versión estable ni envía paquetes a tiendas.

Accessibility Player es una aplicación distinta. Sus archivos históricos en estas ramas no definen la versión de la extensión.


## Organización de descargas (18/12/2026)

`release/3.0.0-edge-package` conserva el trabajo de empaquetado; el mismo ZIP ya se encuentra en [dist/](../dist/README.md) de main. No crear otra línea de desarrollo en esa rama. El ZIP Chrome anterior está en el historial Git, no en el árbol activo. Los nombres de descarga son fijos; se cambia el contenido por commit. La beta conserva su fuente y sus scripts; no se fusionan funciones de la beta en la estable.
