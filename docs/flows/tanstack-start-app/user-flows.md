# User Flows — tanstack-start-app

> Generado por tech-emergentes-flow-mapper · Source: repositorio local
> raíz del repositorio
> (`62d9a524b2afa7aa5afaaa99b37b6ac0a6dbda46`) · 2026-11-30
> Diagrama: ver `INDEX.md`

## Actores

| Actor | Descripción | Evidencia |
|-------|-------------|-----------|
| Usuario autenticado | Usa Overview, My tasks y la gestión de tableros compartidos. | `src/routes/index.tsx:33-80`; `src/routes/tasks.tsx:26-70` |
| Google | Proveedor externo de identidad para iniciar sesión. | `src/routes/auth.google.ts:6-22`; `src/server/auth.ts:33-53` |
| Aplicación | Ejecuta loaders, server functions, autenticación y operaciones de dominio. | `src/lib/dashboard-data.ts:38-70`; `src/server/todo.server.ts:38-80` |

## Pantallas

| ID | Pantalla | Ruta / archivo | Evidencia |
|----|----------|----------------|-----------|
| S1 | Login | `/login` · `src/routes/login.tsx` | `src/routes/login.tsx:10-18`; `src/routes/login.tsx:43-62` |
| S2 | Overview | `/` · `src/routes/index.tsx` | `src/routes/index.tsx:26-31`; `src/routes/index.tsx:33-45` |
| S3 | My tasks | `/tasks` · `src/routes/tasks.tsx` | `src/routes/tasks.tsx:17-24`; `src/routes/tasks.tsx:26-35` |
| S4 | Callback OAuth | `/auth/callback` · `src/routes/auth.callback.ts` | `src/routes/auth.callback.ts:5-16` |

## Flujo F1 — Iniciar sesión y abrir el dashboard

- **Actor:** Usuario.
- **Trigger:** El loader no encuentra un usuario autenticado.
- **Precondiciones:** Existe una cuenta Google válida o el usuario puede iniciar el flujo OAuth.
- **Diagrama:** No se seleccionó un diagrama `workflow`; la arquitectura está en `architecture-dashboard/architecture-dashboard.html`.

| # | Pantalla | Acción del usuario (CTA) | Resultado / siguiente pantalla | Evidencia |
|---|----------|--------------------------|--------------------------------|-----------|
| 1 | S1 Login | Clic en “Continue with Google”. | GET `/auth/google`; se genera estado OAuth y se redirige a Google. | `src/routes/login.tsx:43-62`; `src/routes/auth.google.ts:6-22` |
| 2 | S4 Callback OAuth | Completar autorización Google. | Se procesa el callback, se verifica el ID token y se crea/actualiza el usuario. | `src/routes/auth.callback.ts:5-16`; `src/server/auth.ts:41-78` |
| 3 | S2 Overview o S3 My tasks | Volver a una ruta protegida. | `loadDashboard` carga usuario, dashboard y sharing; sin usuario redirige a S1. | `src/lib/dashboard-data.ts:38-70` |

- **Resultado esperado:** El usuario autenticado ve su workspace.
- **Alternativos / errores:**
  - OAuth cancelado, estado inválido o callback incompleto → S1 con `error`. `src/routes/login.tsx:3-8`; `src/routes/auth-routes.test.ts:19-84`.

## Flujo F2 — Consultar y modificar tareas

- **Actor:** Usuario autenticado.
- **Trigger:** Abrir Overview/My tasks o ejecutar una acción de tarea.
- **Precondiciones:** La request tiene una sesión válida; para un tablero ajeno existe acceso compartido aceptado.
- **Diagrama:** No se seleccionó un diagrama `workflow`; la arquitectura está en `architecture-dashboard/architecture-dashboard.html`.

| # | Pantalla | Acción del usuario (CTA) | Resultado / siguiente pantalla | Evidencia |
|---|----------|--------------------------|--------------------------------|-----------|
| 1 | S2/S3 | Abrir la ruta o cambiar filtros URL. | El loader solicita dashboard y sharing en paralelo. | `src/lib/dashboard-data.ts:48-61` |
| 2 | S2/S3 | Crear, actualizar, completar o borrar una tarea. | La server function valida, autentica y delega a la operación Todo. | `src/server/todo.server.ts:167-236` |
| 3 | S2/S3 | Operar sobre un tablero compartido. | El repositorio mantiene `boardOwnerId` y exige share `ACCEPTED` + rol `EDITOR` para mutaciones. | `src/server/todo-prisma-repository.ts:4-24`; `src/server/todo-prisma-repository.ts:80-120` |

- **Resultado esperado:** El dashboard devuelve la página, resumen, actividad, calendario y tareas persistidas.
- **Alternativos / errores:**
  - Sin autenticación → `Unauthorized` en la server function. `src/server/todo.server.ts:47-55`.
  - Sin acceso al tablero → error de acceso en `ensureBoardViewAccess`. `src/server/board-sharing.ts:107-115`.

## Flujo F3 — Compartir un tablero

- **Actor:** Propietario o destinatario de un tablero.
- **Trigger:** El propietario invita a una cuenta o el destinatario responde a una invitación.
- **Precondiciones:** El actor está autenticado y la entrada supera el esquema Zod correspondiente.
- **Diagrama:** No se seleccionó un diagrama `workflow`; la arquitectura está en `architecture-dashboard/architecture-dashboard.html`.

| # | Pantalla | Acción del usuario (CTA) | Resultado / siguiente pantalla | Evidencia |
|---|----------|--------------------------|--------------------------------|-----------|
| 1 | S2 Overview | Enviar email y rol de invitación. | Se crea o reinicia una invitación BoardShare. | `src/routes/index.tsx:60-80`; `src/server/todo.server.ts:90-101`; `src/server/board-sharing.ts:48-90` |
| 2 | S2 Overview | Aceptar o rechazar invitación. | El cambio queda limitado al destinatario y a estado `PENDING`. | `src/server/todo.server.ts:103-116`; `src/server/board-sharing-prisma-repository.ts:93-99` |
| 3 | S2/S3 | Seleccionar tablero compartido. | Se permite lectura si el share está `ACCEPTED`; edición solo con rol `EDITOR`. | `src/server/board-sharing.ts:107-115`; `src/server/todo-prisma-repository.ts:5-23` |
| 4 | S2/S3 | Revocar, cancelar o abandonar tablero. | El repositorio cambia el estado solo con propietario/destinatario y estado esperado. | `src/server/board-sharing-prisma-repository.ts:100-126` |

- **Resultado esperado:** El tablero aparece en la lista de boards aceptados con permisos explícitos.
- **Alternativos / errores:**
  - Cuenta inexistente, auto-invitación o invitación duplicada → error de dominio. `src/server/board-sharing.ts:54-83`.

## Hallazgos

| Tipo | Detalle | Evidencia |
|------|---------|-----------|
| `[PENDIENTE]` | No se generó un diagrama `workflow`; solo se aprobó `architecture`. | Selección del GATE 3 |
| `[PENDIENTE]` | No se realizó una auditoría exhaustiva de enlaces rotos o pantallas huérfanas porque el alcance aprobado fue arquitectura. | Alcance del GATE 3 |
