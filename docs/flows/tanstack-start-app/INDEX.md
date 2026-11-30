# Flow Mapper — tanstack-start-app

## Source

- **Tipo:** repositorio local
- **Ruta:** raíz del repositorio
- **Remote:** `https://github.com/CarlosEspinosa88/tanstack-start-app.git`
- **Commit:** `62d9a524b2afa7aa5afaaa99b37b6ac0a6dbda46`
- **Modo de evidencia:** `web`; Archify verificó las referencias contra el commit fijado.
- **Fecha:** 2026-11-30

## Diagramas

| Tipo | Alcance | HTML | `finalize` | Browser-check |
|------|---------|------|------------|---------------|
| architecture | Arquitectura completa del dashboard: rutas, server functions, autenticación, dominio, repositorios y PostgreSQL | [`architecture-dashboard/architecture-dashboard.html`](architecture-dashboard/architecture-dashboard.html) | `pass` — validate, deliver y check | `pass` |

### Artefactos de architecture

- Candidato: `architecture-dashboard/candidate.json`
- Referencias verificadas: 24
- Receipts de `finalize` y `browser-check`: generados durante la validación local, no incluidos porque contienen rutas absolutas del entorno.
- Revisión visual perceptual: no solicitada; el browser-check automatizado sí pasó.

## Flujos derivados

Los flujos documentados desde la evidencia de rutas y server functions están en
[`user-flows.md`](user-flows.md). No se generó HTML `workflow` porque el alcance aprobado
fue únicamente `architecture`.

## Gaps `[PENDIENTE]`

- No hay diagrama workflow aprobado para representar visualmente la navegación.
- No se ejecutó una auditoría exhaustiva de links rotos, CTAs sin destino o pantallas huérfanas.
- Archify ofreció opcionalmente un diagnóstico de arquitectura/code analysis; no se ejecutó porque requiere consentimiento separado.

## Handoff sugerido

Para wireframes:

> Usá `tech-emergentes-wireframe-ux-builder` con
> `docs/flows/tanstack-start-app/user-flows.md` como `user-flows`. Los diagramas de referencia
> están en `docs/flows/tanstack-start-app/INDEX.md`.

Para actualizar UI:

> Usá `tech-emergentes-ui-updater` sobre la carpeta de vistas correspondiente. Los hallazgos
> iniciales están en `docs/flows/tanstack-start-app/user-flows.md` § Hallazgos.
