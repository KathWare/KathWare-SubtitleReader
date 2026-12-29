# Ramas de SubtitleReader

28/12/2026. Solo líneas útiles:

- `main`: estable 3.0.0, paquete Edge en dist/ y [publicación en Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/jhehdhlbbdeohhnkoalbiblnldjkoacd).
- `3.1.0-beta`: reconocimiento OCR/IA y nuevos renderizadores, beta.4.

Las ramas 2.2.0-beta, 3.0.0-beta y las preparaciones Codex se retiraron tras comprobar que eran ancestros de main o de 3.1.0-beta. No se incorporan funciones experimentales a la estable.

## Antecedente de empaquetado

El ZIP Edge está en main con el mismo blob del paquete anterior; el commit de preparación se conserva como padre histórico.

| Rama anterior | Commit conservado |
|---|---|
| `release/3.0.0-edge-package` | `11fd4626f66287134286da7ded242d8f0c2564c2` |
