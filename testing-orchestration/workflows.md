# Workflows extremo-a-extremo

Detalle paso a paso de los 10 workflows orquestados por la skill. Cada uno con: disparo canónico, secuencia de comandos, criterio de "hecho", anti-patrones bloqueados.

## Workflow G — Plan-guardian (diseño previo de feature/fix)

**Propósito**: la skill no es solo runner; es co-piloto del arquitecto durante el diseño de cualquier cambio funcional. Asegura que **el plan** incluya tests antes que código, gates antes que fixes, i18n antes que UI, docs antes que merge.

**Disparo canónico**:
- Frase: *"voy a añadir feature X"*, *"voy a refactorizar Y"*, *"vamos a arreglar el bug Z"*, *"diseñemos plan para …"*.
- **Doc de análisis con plan de implementación**: *"vamos a crear un doc de análisis para abordar desde él los cambios/fixes/procedimientos/tasks"* también dispara G — el plan que el documento incluye ES el plan de diseño y debe nacer con la estructura del plan-template (tests afectados, RBAC, i18n, gates, definition of done por PR) + test contracts (§H) e invariantes (§G) vinculantes para la auditoría inter-PR (invariante 11). No requiere que la sesión toque código ni ejecute tests: G aplica en la *redacción* del plan, no solo en su ejecución. La plantilla puede embeberse en el propio doc (una instancia por PR del plan) en lugar de emitirse inline en chat.
- Estar editando código de servicio/ruta/modelo es la señal para invocarla cuando aún no hay plan G activo (no hay auto-trigger por archivo: usa una frase gatillo o el slash).
- Slash: `/testing-orchestration design <título>`.

**Quién es el arquitecto**: el usuario humano, o el agente `fullstack-architect-reviewer` si el usuario lo invoca para reforzar el plan. La skill **colabora**: emite plantilla + checklists; el arquitecto rellena el contenido de dominio; la skill audita el plan resultante.

**Secuencia**:

```
0. Emit plantilla (shell injection):
   !`cat ${CLAUDE_SKILL_DIR}/plan-template.md`

1. Arquitecto rellena el plan:
   - Si humano: edita en chat / fichero markdown / body de PR.
   - Si fullstack-architect-reviewer: agente devuelve plan en formato libre o usando la plantilla.

2. La skill audita los 6 chequeos:
   ✅/⚠️ §1 Tests afectados
   ✅/⚠️ §4 RBAC permission_required
   ✅/⚠️ §6 Gate test-verde + max 3 intentos
   ✅/⚠️ §9 i18n 4 locales
   ✅/⚠️ §10 Plan manual UI (si user-facing)
   ✅/⚠️ §12 Definition of done con checkboxes

3. Reporte:
   - Todos verdes → "plan aprobado, procede a sección 2 (Service)".
   - Algún warning → "RED FLAG: <qué falta>. Override con justificación o corrige el plan."
```

**Criterio de "hecho"**: 6 checks verdes (o overrides justificados) + arquitecto da OK explícito para empezar implementación.

**Anti-patrones bloqueados** (warning + sugerencia):
- Empezar por frontend antes del service.
- Saltar §1 (tests afectados) → siempre reaparece como bug por regresión.
- "Test al final" — no hay paso "tests" final, son gates entre pasos.
- "i18n en otro PR" — refactor consumidores e i18n viven en el mismo sprint.
- "Manual test cuando esté listo" — el plan manual se diseña al inicio.
- 4º intento de fix sin reportar al usuario.

**Smart abreviado**: si el cambio es **solo refactor sin cambio de comportamiento** (rename de variable, extract method puro), G ofrece **plan abreviado** sin §4 (route), §7-§10 (frontend/refactor/i18n/manual). Mantiene siempre §1 (tests afectados), §6 (gate test-verde), §11 (docs si aprendizaje nuevo), §12 (definition of done).

**Colaboración con `fullstack-architect-reviewer`**: la skill **consume** el output del agente como input del paso 1. Best practice: agentes son aislados (su contexto no ve la conversación), skills son persistentes en el contexto principal. El return del agente llega como mensaje de texto a la conversación → la skill (ya cargada) lo audita en el siguiente turno contra los 6 checks. La skill **no obliga** la plantilla literal — acepta cualquier plan que cumpla los 6 chequeos.

---

## Workflow A — Restart dev (site)

**Disparo**:
- Frase: *"down y rebuild dev"*, *"reset stack dev"*, *"restart del site"*.
- Variante completa: *"restart completo"*, *"down y rebuild de todo"*.
- Slash: `/testing-orchestration restart-dev`.

**Secuencia óptima** (compose inteligente):

```bash
./scripts/manage.sh down            # baja stack actual
./scripts/manage.sh build:dev       # rebuild imagen dev
./scripts/manage.sh up:dev          # arranca stack dev ({{dev_url}})
```

**Variante "restart completo"**: incluye prod + test images preconstruidas para que la siguiente acción (test:*, up de producción, etc.) no necesite rebuild adicional:

```bash
./scripts/manage.sh down
./scripts/manage.sh build           # prod images
./scripts/manage.sh build:dev       # dev images
./scripts/manage.sh build:test      # test images
./scripts/manage.sh up:dev          # la variante de desarrollo que declare el peer doc
```

**Criterio de "hecho"**: `up:dev` retorna sin error + `docker ps` muestra contenedores en `(healthy)` + **smoke test post-deploy verde**. La skill reporta `{{dev_url}}` (declarada en `CLAUDE.md`).

**Smoke test post-deploy** (extensión obligatoria del workflow A):

```bash
# Espera a que el backend responda 200 OK en el endpoint de health
ATTEMPTS=30
while [ $ATTEMPTS -gt 0 ]; do
  if curl -sf "{{dev_url}}/api/health" >/dev/null 2>&1; then
    echo "[OK] Backend healthy"
    break
  fi
  ATTEMPTS=$((ATTEMPTS - 1))
  sleep 2
done
[ $ATTEMPTS -eq 0 ] && echo "[FAIL] Backend no responde tras 60s — investigar logs"
```

Si el smoke test falla, NO declarar el restart como exitoso. Levantar logs (`./scripts/manage.sh logs backend --no-follow --tail 100`) y reportar al usuario.

**Cuándo NO**: si `git status` está limpio y no se ha tocado código del sprint actual desde el último build, saltar el ciclo (excepción §"0 Ciclo estándar" doc 053).

**Smart compose** (reglas de optimización):
- Solo `tests/`-only changes → `--no-build` para test:*; ningún rebuild de dev.
- Cambios en `$BACKEND_PATH/` (no-tests) → `build:dev` + `build:test` requeridos antes de validar; `build` (prod) opcional salvo `up`.
- Cambios en `{{frontend_path}}/` → `build:dev`; `build:test` no requerido (frontend no entra en imagen test).
- Cambios en deps (`requirements.txt` / `package.json` o equivalentes) → `--no-cache` obligatorio en cualquier build afectado.

---

## Workflow B — Restart test stack

**Disparo**:
- Frase: *"reset test"*, *"limpia el stack de test"*, *"rebuild test image desde cero"*.
- Auto-trigger ante `relation "users" does not exist` o schema corruption detectado en logs.
- Slash: `/testing-orchestration restart-test`.

**Secuencia**:

```bash
./scripts/manage.sh test:status                # confirmar inventario actual
./scripts/manage.sh test:clean                 # baja db-test + sidecar + ephemeral
./scripts/manage.sh build:test                 # rebuild imagen test (con cache)
# Si hubo cambio de deps:
./scripts/manage.sh build:test --no-cache      # rebuild limpio
```

**Criterio de "hecho"**: `test:status` reporta solo `db-test` (si `--keep-db`) o vacío. Imagen test reconstruida sin error.

**Smart**: `test:clean --keep-db` cuando solo se quiere bajar backend o sidecar y se sabe que el schema actual es válido (ahorra ~30s del recreate de db-test).

> ⚠️ **`test:clean` (y el preflight de `test:*`) baja TAMBIÉN el stack DEV** (backend/frontend/database), no solo los contenedores de test — es **anti-colisión** (nombre/puerto/red). Implicación: **correr tests deja el sitio dev caído.** Si el usuario prueba manualmente desde la UI (en este proyecto el env de compose es alcanzable por DNS y los webhooks de Stripe entran directos), tras cualquier `test:*` hay que **`./scripts/manage.sh up:dev`** para devolver el sitio. Secuencia recomendada cuando se mezcla testing + prueba manual: correr todos los tests primero → `up:dev` final y dejarlo arriba.

> La skill ya **no bundlea copias** de los scripts del proyecto (manage.sh, mt.sh, …) ni hay
> sync check / pre-commit hook que mantener: referencia directamente los `./scripts/*` del repo.
> Ver [installation.md](installation.md) («Scripts del proyecto que la skill referencia»).

---

## Workflow C — Run + audit (canónico de cualquier `test:*`)

**Disparo**:
- Frase: *"lanza test:X"*, *"corre la suite"*, cualquier mención de `test:module/api/bg/stripe/full/unit`.
- Slash: `/testing-orchestration run <test:cmd>`.

**Secuencia**:

```bash
# 1. Pre-flight (auto en test:stripe; manual en otros)
./scripts/manage.sh test:status
docker ps --format '{{.Names}}' | grep -E '_test-(backend-run|stripe-cli)' && \
  ./scripts/manage.sh test:clean --keep-db

# 2. Image freshness check (LA SKILL ES LA AUTORIDAD): rebuild silencioso si la imagen test está
#    stale vs el código backend. El algoritmo NO se duplica aquí — es el del Pre-flight CANÓNICO de
#    running-tests.md ("## Pre-flight (compartido por workflows B/C/D)"): content-hash por label src_hash,
#    fallback mtime con epoch UTC, parametrizado por BACKEND_PATH/TESTS_SUBPATH. Precedencia de flags:
#    --build fuerza rebuild; --no-build salta (warn si stale); sin flag → el freshness check decide.

# 3. Run con captura
./scripts/manage.sh test:<tipo> [<submodulo>] [<flags>] >/tmp/test_debug.log 2>&1

# 4. Audit del run dir unificado
RUN_DIR=$(ls -td logs/test_runs/*/ | head -1)
cat "${RUN_DIR}summary.log"
grep -nE "PASSED|FAILED|ERROR|CRITICAL|InternalError" "${RUN_DIR}backend.log" | head -30
[ -f "${RUN_DIR}backend_heavy.log" ] && grep -nE "FAILED|ERROR" "${RUN_DIR}backend_heavy.log" | head -20
[ -f "${RUN_DIR}stripe_cli.log" ] && grep -nE "\[ERROR\]|5[0-9]{2}|refused|timeout" "${RUN_DIR}stripe_cli.log" | head -20
```

**Criterio de "hecho"**: la skill emite veredicto con:
- Resumen pytest (PASS/FAIL/SKIP por fase).
- Path del run dir.
- Lista de errores significativos con `file:line` de log.
- Bloque cobertura: `[OK]` / `[N/A]` / `[DISCREPANCIA]` por archivo según fixture levantado.

**Smart auto-recovery**: si phase 4-5 falló por colisión detectada en preflight, la skill se auto-recovery con `down → test:clean → re-launch` **un único re-intento**, no en bucle.

---

## Workflow D — Test → fix → re-run (regression loop)

**Disparo**:
- Cualquier mutación a `$BACKEND_PATH/services/*`, `$BACKEND_PATH/routes/*`, `$BACKEND_PATH/repositories/*`, `$BACKEND_PATH/models.py` (default `BACKEND_PATH=backend`).
- Bug fix referenciado.
- Refactor anunciado por el usuario.
- Invocado desde G (paso 6) o standalone.

**Secuencia obligatoria**:

```
0. BASELINE — antes de cualquier fix: correr la suite afectada (workflow C)
   y confirmar VERDE. Si arranca roja, primero estabilizar.

1. ADD FAILING E2E TEST — para el bug/feature: añadir un test E2E que
   falle capturando el comportamiento incorrecto/faltante. Ejecutarlo y
   confirmar que EFECTIVAMENTE FALLA, y que falla por el motivo esperado.

   E2E = test de API contra el sidecar stripe-cli con eventos REALES
   (test:stripe). La acción se dispara por NUESTRO endpoint; los efectos
   se esperan de los eventos que el proveedor emite de verdad.
   Un unitario con mocks reproduce tu hipótesis del bug, así que se
   pondrá verde con el fix aunque el bug siga vivo por el camino real —
   y encima dejará un test que aparenta cubrirlo.

   Si el endpoint lo usa un cliente propio (pantalla, app, integración),
   la petición del test es la que ese cliente manda: cuerpo entero (lo
   que tenía cargado, no solo el campo que cambió), cabeceras y
   secuencia; y se comprueba el estado que conserva —caché, versión—
   (invariante 67).

   PROHIBIDO (invariantes 22 y 36) — dan verde falso:
     - inyectar webhooks con payload propio,
     - escribir/retocar la BBDD para colocar el escenario,
     - aserciones que no prueban el E2E: comprobar lo que el propio
       test fabricó, cuerpos bajo if/try que pueden no ejecutarse,
       o afirmar algo lateral en lugar del hecho bajo prueba.

   El test se ve fallar ANTES de tocar producción. Un test escrito
   después del fix no ha demostrado nunca fallar, así que no se sabe si
   comprueba algo.

   Si falla por un motivo DISTINTO del esperado, eso es diagnóstico
   nuevo: clasificarlo (invariante 35) antes de continuar al paso 2.

   Si el caso no es alcanzable E2E: sondear antes de darlo por
   imposible; si aun así no hay vía, DECLARARLO y dejar escrito en el
   unitario sustituto qué parte del camino real no cubre.

2. FIX — aplicar cambio mínimo de producción que hace pasar el test
   nuevo. Sin tocar otros tests.

3. RE-RUN TARGET — el test nuevo + tests previamente existentes del
   módulo. Confirmar test nuevo PASSED.

4. RE-RUN SUITE AFECTADA — workflow E define el alcance (tests del
   módulo + tests que importan los módulos cambiados + smokes).
   Confirmar 0 regresiones.

5. AUDIT — workflow C audit completo (run dir, sidecar si stripe).

6. STOP-CONDITION — máx 3 intentos por defecto (variable).
   Si al 3º sigue rojo, la skill detiene el ciclo y reporta:
     (a) hipótesis de causa raíz acumuladas,
     (b) evidencia de cada intento (resumen),
     (c) opciones de fix alternativas o bloqueos identificados.
```

**Criterio de "hecho"**: scope verde **Y** suite afectada verde **Y** xfail/xpass markers sincronizados (regla §10 doc 053) **Y** bug tracker actualizado si aplica (PR #/commit hash).

**Stop-condition variable**: 3 es el default; el arquitecto puede subir/bajar con razón documentada en el reporte. Ej. *"intento 2 reveló cambio de invariante; subo a 5 con justificación X"*.

**Anti-patrones bloqueados explícitamente**:
- Tocar el assert del test para que pase.
- Saltar BASELINE ("seguro está verde").
- Fix sin test nuevo (no captura la regresión futura).
- Cuarto intento sin reportar al usuario.

**Autonomía**: workflow D ejecuta el loop sin pedir confirmación intermedia (per decisión #6). Reporta avance al usuario al cerrar cada intento.

---

## Workflow E — Detect tests afectados por un cambio

**Disparo**:
- Tras modificar ficheros, invócala para listar los tests afectados (no hay auto-trigger por archivo; usa la frase o el slash).
- Frase: *"qué tests cubren este cambio"*, *"qué tests están afectados"*.
- Slash: `/testing-orchestration affected`.
- Paso 1 de G.

**Algoritmo** (parametrizado por `BACKEND_PATH`, default `backend`):

```
BACKEND_PATH="${BACKEND_PATH:-backend}"
TESTS_DIR="${TESTS_DIR:-$BACKEND_PATH/tests}"

1. Listar archivos modificados:
   git diff --name-only origin/main...HEAD
   git diff --name-only HEAD

2. Para cada archivo en $BACKEND_PATH/{services,routes,repositories,models.py}:

   VÍA CANÓNICA — el grafo (invariante 27). La pregunta "qué tests tocan esto"
   es una pregunta sobre RELACIONES, no sobre texto:
   - search_graph  -> símbolos públicos que define el archivo cambiado
   - trace_path(<símbolo>, mode=calls)  -> llamadores, incluidos los tests;
                     alcanza alias de import, reexports y herencia, que es
                     justo lo que la búsqueda textual NO ve
   - trace_path(..., mode=data_flow)    -> si el cambio toca un dato que viaja
                     (importe, id de ciclo, estado) y no solo una firma

   FALLBACK DE URGENCIA (MCP caído / clon sin indexar). Se permite, pero el
   resultado NO es un inventario: es una aproximación que hay que ETIQUETAR
   como tal en el entregable (invariante 27, protocolo de fallback). Ampliar
   el patrón a propósito, porque el riesgo es lo que se queda fuera:
       grep -lE "from ($BACKEND_PATH\.)?services\.<modulo>|import.*<modulo>" "$TESTS_DIR"
       grep -lE "<ClaseONombrePublico>" "$TESTS_DIR"
       grep -lE "<dominio>" "$TESTS_DIR"

3. Mapear archivos cambiados → tests recomendados:

   | Archivo cambiado | Tests (por grafo) | Vía | Cobertura |

   "Vía" = grafo | texto(fallback). Si alguna fila es texto(fallback), el
   informe lo dice arriba en una línea: la lista puede estar incompleta y no
   debe leerse como exhaustiva.

4. Si cambios en $BACKEND_PATH/models.py (o equivalente):
   ALERTA: probable migración Alembic → workflow H (validate migrations).
   ALERTA: model checklist del peer doc del proyecto.

5. Si cambios en config / feature flags / policies del proyecto:
   ALERTA: tests deben configurar la policy explícitamente
   (regla §7 policies.md).
```

**Criterio de "hecho"**: tabla de cobertura entregada al usuario; el usuario decide alcance de run (workflow C). La skill **no** lanza tests sola sin confirmación cuando es loop D iniciado por feature change.

**Smart**: si cambios solo en `$BACKEND_PATH/tests/` → workflow C directo; no se necesita cobertura cruzada.

---

## Workflow F — Manual UI test (user-perspective)

**Disparo**:
- Frase: *"verificación manual"*, *"prueba desde la UI"*, *"test manual"*, *"flujo desde la perspectiva del usuario"*.
- Slash: `/testing-orchestration manual <feature>`.
- Paso 10 de G.

**Secuencia** (regla §"0" doc 053):

```
1. WORKFLOW A (rebuild dev) — siempre antes del guion, en background.

2. SELECT TEST — el arquitecto (skill) elige qué validar:
   - post-fix recientes,
   - zonas de baja cobertura automatizada,
   - cambios user-facing,
   - regresión por intuición del usuario.

3. PREP DATA — vía API admin token (preferido). Variables resueltas desde CLAUDE.md:
   BASE="${DEV_URL:?CLAUDE.md §dev URL}"
   TEST_ADMIN_EMAIL="${TEST_ADMIN_EMAIL:?CLAUDE.md §test creds}"
   TEST_ADMIN_PASS="${TEST_ADMIN_PASS:?CLAUDE.md §test creds}"
   ADMIN_TOKEN=$(curl -s "$BASE/api/auth/login" \
     -H 'Content-Type: application/json' \
     -d "{\"email\":\"$TEST_ADMIN_EMAIL\",\"password\":\"$TEST_ADMIN_PASS\"}" \
     | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
   curl -s -X POST "$BASE/api/<endpoint>" \
     -H "Authorization: Bearer $ADMIN_TOKEN" -d '...'
   Nunca INSERT crudo (ver policies.md §13).

4. ENTREGA GUION al usuario:
   - URL ($BASE — declarada en CLAUDE.md),
   - credenciales (CLAUDE.md §test creds),
   - pasos UI numerados, lenguaje no técnico,
   - "qué esperar ver" tras cada paso clave.

5. AUDIT EN PARALELO mientras el usuario clica:
   ./scripts/manage.sh logs backend --no-follow --since 5m --tail 200
   ./scripts/manage.sh db:query "SELECT ... FROM ..."
   # Stripe API si aplica (db:py):
   ./scripts/manage.sh db:py "import stripe; print(stripe.Subscription.retrieve('sub_...'))"

6. REPORTE CLASIFICADO con sección "Impacto":
   - [ ] Comportamiento correcto → matriz manual
   - [ ] Test gap → propuesta automatización
   - [ ] Bug → entrada en 051_bug_tracker.md (activo)
   - [ ] Feature gap / UX gap / Doc gap

7. NO cerrar sin clasificar (regla anti-trampa).
```

**Criterio de "hecho"**: reporte con veredicto + clasificación impacto + próximo paso recomendado.

**Cuándo `mt.sh`**: flujos que dependen de Stripe real (subscription, payment method). `mt.sh` resuelve `BASE_URL`, `ADMIN_TOKEN`, `CUSTOMER_ID`, `PM_ID`, `STRIPE_PRICE` automáticamente.

**Cuándo NO `mt.sh`**: setup de datos puros sin Stripe (productos ecommerce, cursos). Usar admin token + curl directamente.

---

## Workflow H — Validate migrations

**Disparo**:
- Auto-trigger al editar `{{migrations_path}}` — path Alembic del proyecto, declarado en `CLAUDE.md`. Override via `MIGRATIONS_DIR` env var si el layout difiere del placeholder.
- Frase: *"valida migraciones"*, *"comprueba migration IDs"*, *"check Alembic"*.
- Slash: `/testing-orchestration validate-migrations`.

**Secuencia**:

```bash
./scripts/validate_migrations.sh
```

**Generación (autogen contra el contenedor VIVO, no a mano)**:
- **SIEMPRE generar por autogen de Flask-Migrate** (diff del modelo + auto-ID único), corriendo `flask db migrate` **dentro del contenedor backend YA LEVANTADO** (`docker exec`, bind-mount = modelos nuevos) — que es donde el host `database` resuelve y el autogen ve el código actual. Si el orquestador del proyecto expone un subcomando para esto (en el proyecto de origen: `./scripts/manage.sh db:revision -m "..."`), úsalo; si no existe, **créalo en el orquestador** (modelado sobre el patrón `docker exec <backend-vivo>` de `tasks:sync`/`db:py`) y documéntalo — **no** uses la variante `run --rm` con imagen horneada (modelos viejos → no detecta cambios) ni `flask db migrate` desde el host (no resuelve `database`).
- **REVISA SIEMPRE el fichero generado**: el autogen suele capturar *drift* del schema dev NO relacionado con tu cambio (índices/FKs/constraints de otras tablas) — recórtalo dejando solo tu cambio. Si la columna nueva es `NOT NULL` sobre una tabla con filas, añade `server_default` (y luego `op.alter_column(..., server_default=None)`) o el upgrade falla.
- **NO escribir a mano** salvo excepción justificada (autogen no disponible). Si es manual (o al recortar el autogen): ID con `uuid` + **patrón robusto idempotente** (cada op guardada contra el schema real vía `sa.inspect(bind)`, re-ejecutable).

**Comprobaciones** (regla §6 CLAUDE.md):
- IDs únicos (no duplicados entre archivos).
- IDs no genéricos (`a1b2c3d4e5f6` blacklisteado).
- `down_revision` chain coherente sin gaps.

**Si detecta problema**:
1. Reportar archivo conflictivo.
2. Proponer fix: regenerar ID con `python -c "import uuid; print(uuid.uuid4().hex[:12])"`.
3. Si IDs duplicados → cuál migración mantiene el ID y cuál se renombra (cronología).

**Criterio de "hecho"**: script retorna 0 + workflow C `test:module` o `test:api` confirma que `flask db upgrade` aplica sin error en imagen test.

---

## Workflow I — Sprint status report

**Disparo**:
- Frase: *"report del sprint"*, *"estado del testing"*, *"resumen de runs"*.
- Slash: `/testing-orchestration status`.

**Secuencia**:

```bash
# 1. Últimos 5 runs
ls -td logs/test_runs/*/ | head -5 | while read dir; do
  echo "=== $dir ==="
  cat "${dir}summary.log" | head -20
done

# 2. Bugs abiertos (activo)
grep -cE "^### BUG-" docs/analysis/051_bug_tracker.md
grep -E "^### BUG-" docs/analysis/051_bug_tracker.md

# 3. Bugs cerrados último mes (gemelo)
grep -cE "^### BUG-" docs/analysis/051_bug_tracker_history.md
# Filtrar por fecha del último mes si el formato lo permite

# 4. Markers flaky / xfail
TESTS_DIR="${TESTS_DIR:-${BACKEND_PATH:-backend}/tests}"
grep -rnE "@pytest.mark.(xfail|stripe_flaky|bg_flaky|stripe_heavy)" "$TESTS_DIR" | wc -l
grep -rnE "@pytest.mark.(xfail|stripe_flaky|bg_flaky)" "$TESTS_DIR"

# 5. git status del scope (la skill ya no bundlea scripts → sin sync check)
git status --short "${BACKEND_PATH:-backend}/" scripts/ skills/testing-orchestration/
```

**Reporte estructurado**:

```
## Sprint status — <fecha>

### Últimos 5 runs
<tabla con timestamp, label, verdict, errores principales>

### Bugs activos (mínimo)
- BUG-XXX: <título> — open / fixing
- ...

### Bugs cerrados último mes
<n> bugs en 051_bug_tracker_history.md

### Markers vivos
- xfail: N
- stripe_flaky: N
- bg_flaky: N
- stripe_heavy: N

### Divergencia scripts repo ↔ skill
[OK] / [DIVERGE: <archivo>]

### Cambios pendientes
<git status output>
```

**Criterio de "hecho"**: reporte entregado al usuario en un único mensaje.

---

## Workflow J — i18n coherence

**Disparo**:
- Auto-trigger al editar `{{locales_path}}` — path al directorio i18n declarado en `CLAUDE.md` del proyecto, override via `LOCALES_DIR` env var.
- Frase: *"actualiza i18n"*, *"añade traducción"*, *"i18n missing locale"*.

**Secuencia (locales y namespaces dinámicos — agnóstico al proyecto)**:

```bash
LOCALES_DIR="${LOCALES_DIR:-client/public/locales}"
USER_MANUAL_PATH="${USER_MANUAL_PATH:-}"  # path al user manual del proyecto si existe; declarado en CLAUDE.md (vacío = skip cross-check)

# 1. Detectar archivos editados
LOCALES_CHANGED=$(git diff --name-only "$LOCALES_DIR" 2>/dev/null)
[ -z "$LOCALES_CHANGED" ] && echo "Sin cambios en locales; skip" && exit 0

# 2. Detectar la lista REAL de locales del proyecto (en lugar de hardcoded es/en/fr/it)
LOCALES=()
for dir in "$LOCALES_DIR"/*/; do
  [ -d "$dir" ] && LOCALES+=("$(basename "$dir")")
done
[ ${#LOCALES[@]} -lt 2 ] && echo "Solo 1 locale; coherencia trivial" && exit 0
echo "Locales detectados: ${LOCALES[*]}"

# 3. Detectar namespaces (archivos .json en cada locale)
REFERENCE_LOCALE="${LOCALES[0]}"
NAMESPACES=()
for f in "$LOCALES_DIR/$REFERENCE_LOCALE"/*.json; do
  [ -f "$f" ] && NAMESPACES+=("$(basename "$f" .json)")
done

# 4. Para cada namespace tocado, comparar claves entre TODOS los locales detectados
for ns in "${NAMESPACES[@]}"; do
  ref_file="$LOCALES_DIR/$REFERENCE_LOCALE/$ns.json"
  [ ! -f "$ref_file" ] && continue
  KEYS_REF=$(python3 -c "import json; d=json.load(open('$ref_file')); print('\n'.join(sorted(d.keys())))")
  for lang in "${LOCALES[@]:1}"; do
    target_file="$LOCALES_DIR/$lang/$ns.json"
    [ ! -f "$target_file" ] && echo "MISSING: $target_file" && continue
    KEYS_LANG=$(python3 -c "import json; d=json.load(open('$target_file')); print('\n'.join(sorted(d.keys())))")
    DIFF=$(diff <(echo "$KEYS_REF") <(echo "$KEYS_LANG"))
    [ -n "$DIFF" ] && echo "WARN: $ns $REFERENCE_LOCALE ↔ $lang divergent:" && echo "$DIFF"
  done
done

# 5. Cross-check user manual (opcional — solo si existe)
if [ -f "$USER_MANUAL_PATH" ]; then
  NEW_KEYS=$(git diff "$LOCALES_DIR/$REFERENCE_LOCALE/" 2>/dev/null | \
    grep '^+.*":' | grep -oE '"[^"]+"' | head -20)
  for key in $NEW_KEYS; do
    grep -q "$key" "$USER_MANUAL_PATH" || \
      echo "INFO: clave $key añadida en i18n; ¿documentar en user manual?"
  done
fi

# 6. Cross-check tests (parametrizado)
TESTS_DIR="${TESTS_DIR:-${BACKEND_PATH:-backend}/tests}"
for key in $NEW_KEYS; do
  grep -rln "$key" "$TESTS_DIR" 2>/dev/null | head -3
done

# 7. CÓDIGO → LOCALE (gap real, gotcha frecuente): toda clave `t("ns:key")` USADA en el código debe
#    EXISTIR en el locale de referencia. Una clave usada con `defaultValue` pero AUSENTE de TODOS los
#    locales se sirve como ese defaultValue (idioma de desarrollo) y sale MONOIDIOMA sin aviso — el diff
#    cross-locale del paso 4 NO la detecta (todos los locales "coinciden" en su ausencia).
#    IMPORTANTE (multilínea-safe): extraer por el PATRÓN de la clave (`"ns:algo.sub"`), NUNCA por la
#    línea completa del `t(...)` — el `defaultValue` suele ir en OTRA línea que el `t("ns:key", {`, así
#    que un regex de una sola línea SE SALTA esas claves (así se coló `citas.auth_note` monoidioma).
CODE_DIR="${FRONTEND_SRC:-client/src}"
for ns in "${NAMESPACES[@]}"; do
  ref_file="$LOCALES_DIR/$REFERENCE_LOCALE/$ns.json"
  [ ! -f "$ref_file" ] && continue
  grep -rhoE "\"$ns:[a-zA-Z0-9_.]+\"" "$CODE_DIR" 2>/dev/null | sed -E "s/\"$ns:(.+)\"/\1/" | sort -u | \
  while IFS= read -r key; do
    [ -z "$key" ] && continue
    python3 - "$ref_file" "$key" <<'PYEOF' || echo "MISSING-IN-CODE: $ns:$key (usado en código, ausente del locale; hoy sale con su defaultValue)"
import json, sys
o = json.load(open(sys.argv[1]))
for p in sys.argv[2].split('.'):
    if not isinstance(o, dict) or p not in o:
        sys.exit(1)
    o = o[p]
PYEOF
  done
done
```

**Criterio de "hecho"**: reporte con:
- Gaps de cobertura entre los N locales detectados dinámicamente (claves añadidas a 1 idioma pero faltantes en otros).
- **Cobertura código→locale** (paso 7): ninguna clave `t("ns:key")` usada en el código ausente del locale de referencia (las que solo viven en `defaultValue` salen monoidioma). Extracción **multilínea-safe** (por patrón de clave, no por línea del `t(`).
- Sugerencia de actualizar user manual si la string es user-facing relevante (omitido si no hay user manual).
- Tests que asseran la string (verificar que se actualicen si la traducción cambia).

**Coste**: muy bajo (solo lectura + diff JSON).

**Portabilidad**: el script no asume número de idiomas ni namespaces. Lee del filesystem la realidad del proyecto. Si el proyecto no tiene i18n, el workflow se omite por completo (no hay path en `paths:` que lo dispare).

---

## Workflow K — Self-check de adopción

**Disparo**:
- Slash: `/testing-orchestration self-check`.
- Frase: *"verifica que la skill funciona en este proyecto"*, *"adopción skill"*.
- Recomendado al adoptar la skill en un proyecto nuevo (post-clone), o tras cambios en `paths:` del frontmatter.

**Secuencia**:

```bash
echo "=== Self-check testing-orchestration ==="
ERRORS=0

# 1. Peer doc presente
if [ ! -f "CLAUDE.md" ] && [ ! -f ".claude/CLAUDE.md" ]; then
  echo "[FAIL] CLAUDE.md no encontrado — skill no es usable sin peer doc"
  ERRORS=$((ERRORS + 1))
else
  echo "[OK] Peer doc presente"
fi

# 2. Orquestador ejecutable
if [ ! -x "scripts/manage.sh" ]; then
  echo "[FAIL] scripts/manage.sh no ejecutable o ausente"
  ERRORS=$((ERRORS + 1))
else
  echo "[OK] Orquestador presente y ejecutable"
fi

# 3. Stack Docker (pieza fundamental — daemon, compose v2, compose files, servicios)
echo "--- Stack Docker ---"

# D1. Daemon vivo
if ! docker info >/dev/null 2>&1; then
  echo "[FAIL] Docker daemon no responde — arrancar dockerd o verificar permisos del socket (grupo 'docker')"
  ERRORS=$((ERRORS + 1))
else
  echo "[OK] Docker daemon vivo"
fi

# D2. compose v2 (manage.sh asume CLI plugin v2, no docker-compose legacy)
if ! docker compose version >/dev/null 2>&1; then
  echo "[FAIL] 'docker compose' v2 no disponible — manage.sh asume CLI plugin v2"
  ERRORS=$((ERRORS + 1))
else
  echo "[OK] docker compose v2 disponible"
fi

# D3. Compose files referenciados por manage.sh existen físicamente
COMPOSE_FILES=$(grep -hoE 'docker-compose[^[:space:]"'"'"']*\.ya?ml' scripts/manage.sh 2>/dev/null | sort -u)
if [ -z "$COMPOSE_FILES" ]; then
  echo "[INFO] Sin referencias a compose files en manage.sh — proyecto sin Docker o usa otro mecanismo"
else
  for f in $COMPOSE_FILES; do
    if [ -f "$f" ]; then
      echo "[OK] Compose file presente: $f"
    else
      echo "[FAIL] Compose file referenciado en manage.sh pero ausente en disco: $f"
      ERRORS=$((ERRORS + 1))
    fi
  done
fi

# D4. Servicios mínimos declarados (override via EXPECTED_SERVICES env)
EXPECTED_SERVICES="${EXPECTED_SERVICES:-backend db-test}"
for svc in $EXPECTED_SERVICES; do
  found=0
  for f in $COMPOSE_FILES; do
    [ -f "$f" ] || continue
    if grep -qE "^[[:space:]]+${svc}:" "$f"; then found=1; break; fi
  done
  if [ $found -eq 1 ]; then
    echo "[OK] Servicio compose '$svc' declarado"
  else
    echo "[FAIL] Servicio compose '$svc' no encontrado — adaptar EXPECTED_SERVICES si el proyecto usa otros nombres"
    ERRORS=$((ERRORS + 1))
  fi
done

# D5. Imagen test construida (warn si no — primer test:* la crea via build:test)
TEST_IMG=$(docker images --format '{{.Repository}}:{{.Tag}}' 2>/dev/null | grep -E 'test-backend' | head -1)
if [ -z "$TEST_IMG" ]; then
  echo "[WARN] Imagen test no construida — primer 'test:*' la creará via build:test"
else
  echo "[OK] Imagen test presente: $TEST_IMG"
  # D6. Label src_hash para freshness check robusto
  IMG_HASH=$(docker image inspect "$TEST_IMG" --format '{{ index .Config.Labels "src_hash" }}' 2>/dev/null)
  if [ -z "$IMG_HASH" ] || [ "$IMG_HASH" = "<no value>" ]; then
    echo "[WARN] Imagen test sin label 'src_hash' — freshness check usará fallback mtime (más falsos positivos)"
  else
    echo "[OK] Imagen test con label src_hash=$IMG_HASH"
  fi
fi

# D7. Red externa proxy (info — relevante solo si 'up' prod la requiere)
if grep -qE "external.*name.*proxy|networks:.*proxy" scripts/manage.sh docker-compose*.yml 2>/dev/null; then
  if docker network ls --format '{{.Name}}' 2>/dev/null | grep -qE '^proxy$'; then
    echo "[OK] Red externa 'proxy' presente"
  else
    echo "[INFO] Red externa 'proxy' no existe — 'up' prod fallará en esta máquina; usar 'up:dev'"
  fi
fi

# 4. Subcomandos esperados del orquestador
for cmd in test:status test:clean test:unit test:module build:test; do
  if ! ./scripts/manage.sh 2>&1 | grep -q "$cmd"; then
    echo "[WARN] Subcomando '$cmd' no documentado en manage.sh — adaptar workflows si difiere"
  fi
done

# 5. Paths del frontmatter resuelven (parametrizado por BACKEND_PATH)
BACKEND_PATH="${BACKEND_PATH:-backend}"
for p in "$BACKEND_PATH/services" "$BACKEND_PATH/routes" pytest.ini; do
  if [ ! -e "$p" ]; then
    echo "[WARN] Path '$p' no existe en este proyecto — adaptar 'paths:' del frontmatter o exportar BACKEND_PATH"
  fi
done

# 6. Locales dinámicos
LOCALES_DIR="${LOCALES_DIR:-client/public/locales}"
if [ -d "$LOCALES_DIR" ]; then
  N_LOCALES=$(ls -d "$LOCALES_DIR"/*/ 2>/dev/null | wc -l)
  echo "[INFO] Locales detectados: $N_LOCALES en $LOCALES_DIR"
else
  echo "[INFO] Sin i18n — workflow J no aplicable"
fi

# 7. Bug tracker dual
ACTIVE="${BUG_TRACKER_ACTIVE:-docs/analysis/051_bug_tracker.md}"
HISTORY="${BUG_TRACKER_HISTORY:-docs/analysis/051_bug_tracker_history.md}"
[ -f "$ACTIVE" ] && echo "[OK] Bug tracker activo: $ACTIVE" || echo "[WARN] $ACTIVE ausente — crearlo con plantilla"
[ -f "$HISTORY" ] && echo "[OK] Bug tracker history: $HISTORY" || echo "[WARN] $HISTORY ausente — crearlo con plantilla"

# 8. Markers pytest
PYTEST_INI="${PYTEST_INI:-pytest.ini}"
[ -f "$PYTEST_INI" ] || PYTEST_INI="$BACKEND_PATH/pytest.ini"
if [ -f "$PYTEST_INI" ]; then
  for m in stripe_integration stripe_heavy stripe_flaky bg_flaky; do
    grep -q "$m" "$PYTEST_INI" || echo "[INFO] Marker '$m' no registrado en $PYTEST_INI — workflows Stripe/flaky requieren registro"
  done
else
  echo "[WARN] pytest.ini no encontrado en raíz ni en \$BACKEND_PATH ($BACKEND_PATH) — verificar configuración (CLAUDE.md §pytest)"
fi

# (la skill ya no bundlea scripts del proyecto → no hay sync check que hacer;
#  solo se referencian los ./scripts/* del repo, verificados en el paso del orquestador)

echo "=== Self-check completado: $ERRORS error(es) críticos ==="
[ $ERRORS -eq 0 ] && echo "Skill lista para usar" || echo "Skill NO usable hasta resolver errores [FAIL]"
```

**Criterio de "hecho"**: 0 errores `[FAIL]`. Los `[WARN]` son informativos — se aceptan o se sustituye en `paths:` / vars de entorno.

**Cuándo ejecutar**:
- Primera vez que se usa la skill en un proyecto.
- Tras renombrar paths o estructura.
- Antes de declarar "skill funcional" en el peer doc del proyecto.

---

## Workflow L — Release & versionado (semver bump previo al build)

**Disparo**:
- Frase: *"vamos a hacer release"*, *"haz release"*, *"bump version"*, *"tag de release"*, *"tagea"*, *"tag it"*, *"version:tag"*, *"deploy"*, *"release notes"*, *"dev notes"*, *"escribe/redacta las release notes"*, *"actualiza las release notes / las RN"*, *"escribe las RN"*, *"qué tenemos para push"*, *"estamos para push"*.
- Slash: opcional, también disparable con `/loop` o directo.
- Pre-requisito cuando el build de un servidor de despliegue (preproducción, producción) va a consumir el repo con tag estable identificable.

**Principios**:
1. **Una sola máquina source-of-truth crea tags.** El comando `manage.sh version:tag` exige flag `--release` para impedir uso accidental en servers de deploy (dos máquinas creando `v0.5.1` en paralelo causaría colisión en `git push --tags`).
2. **Los deploys NO crean tags; los consumen.** Cualquier server hace `git pull` → recibe el tag → `git describe` lo ve → el build embebe `GIT_DESCRIBE=v0.5.1` como build arg → `/api/version` lo expone.
   **⚠️ Secuencia OBLIGATORIA en el server de deploy (la ejecuta el responsable, invariante 64; incidente real)**: `git pull` puede traer el COMMIT sin el TAG (el tag se pushea segundos después del push de main; un fetch en medio se lo pierde) → el build hornea el tag ANTERIOR y la trazabilidad incidente↔código miente. Regla:
   ```bash
   git pull --ff-only origin main
   git fetch --tags origin                 # SIEMPRE, aunque el pull parezca al día
   git describe --tags                     # GATE: debe ser EXACTAMENTE el tag esperado, sin sufijo -N-g
   ./scripts/manage.sh build && ./scripts/manage.sh up:prod   # el describe se hornea EN el build
   curl -s https://<dominio>/api/version   # verificar "describe" == tag esperado
   ```
   Si `git describe --tags` no da el tag esperado, NO buildear — investigar primero. Un build con describe stale requiere REBUILD tras traer el tag (mismo código, identificador distinto).
3. **La decisión `--patch|--minor|--major` es humana.** Inferencia automática es siempre frágil. Heurística clara abajo.

**Heurística para decidir el bump** (aplicar consistentemente):

| Bump | Cuándo | Ejemplos típicos del proyecto |
|---|---|---|
| `--patch` | Bugfix puntual, mejora UX menor, ajuste config. Sin tablas nuevas, sin endpoints nuevos, sin cambio de contrato. | Fix mapa multi-location (fitBounds), restore ownership rewrite, prompt MinIO sin ambigüedad. |
| `--minor` | Feature nueva retrocompatible. Endpoints/tablas/módulos añadidos. Comportamiento previo intacto. | Nuevo módulo appointments, nueva integración (DHL, Amazon), nueva pantalla admin. |
| `--major` | Breaking change. Schema sin rollback, contrato API roto, refactor que rompe consumers (mobile, ext). | Reescritura del modelo membership, cambio del payload n8n_auto_branding, migración Postgres sin downgrade seguro. |

**Secuencia canónica** (release machine = dev local):

```bash
# 0. Pre-condición: working tree limpio + main al día con origin.
git status                                    # debe ser "nothing to commit"
git pull --ff-only origin main

# 1. Verificar estado actual del versionado.
./scripts/manage.sh version:current
# Muestra: build label (GIT_DESCRIBE) + último tag semver + commits since.

# 1b. PROMOVER RELEASE_NOTES.md — MANUAL y ANTES del tag.
#     `version:tag` NO toca RELEASE_NOTES (solo crea/pushea el tag); si no promueves
#     aquí, el tag apunta a un commit sin su bloque versionado. Promover = renombrar
#     la cabecera `## Unreleased` a `## vX.Y.Z — YYYY-MM-DD` (versión y fecha REALES
#     del tag que vas a crear; nunca cabecera sin fecha) y dejar ENCIMA una
#     `## Unreleased` nueva y VACÍA (solo cabecera, sin subtítulos). Es mover+renombrar,
#     no reescribir. Da al tag un `-m` con título real (no lo dejes vacío/genérico).
#     Commitea y pushea main para que el tag incluya el bloque:
git add RELEASE_NOTES.md
git commit -m "docs(release-notes): promover Unreleased → vX.Y.Z"
git push origin main

# 2. Decidir bump según la heurística arriba. Mensaje con título real (no vacío).
./scripts/manage.sh version:tag --release --patch -m "Fix mapa multi-location + restore ownership"
# Equivalentes según caso:
# ./scripts/manage.sh version:tag --release --minor -m "Módulo appointments fase pública"
# ./scripts/manage.sh version:tag --release --major -m "Membership v2 (breaking)"

# Output esperado: "[SUCCESS] Tag 'vX.Y.Z' pusheado a origin".

# 3. Si necesitas verificar el tag antes de pushear (raro):
./scripts/manage.sh version:tag --release --patch --local-only
git show v0.0.1                               # inspeccionar
git push origin v0.0.1                        # cuando estés conforme
```

**En los servers de deploy** (preproducción, producción) — flujo NORMAL. **Lo ejecuta el responsable**; Code se lo entrega como comando y no lo lanza por su cuenta (invariante 64):

```bash
cd <ruta del sitio en el servidor>
git pull                                      # trae tags via fetch automático
./scripts/manage.sh build                     # GIT_DESCRIBE=vX.Y.Z embebido
./scripts/manage.sh up:prod                   # /api/version expondrá vX.Y.Z
```

**Verificación post-deploy**:

```bash
curl -s http://<host>/api/version | jq .describe
# Debe coincidir con el tag recién creado (e.g. "v0.1.0").
```

**Anti-patrones**:
- **No crear tags desde el servidor de despliegue.** El guard `--release` te bloquea, pero la disciplina es no intentarlo.
- **No reusar nombre de tag** (`git tag -f` o `--force`). Tags semver son inmutables por contrato — si rompiste algo, bumpea otro patch.
- **No mezclar formatos de tag.** Mantener `vX.Y.Z` semver puro; tags legacy como `v-n8n-integrations-round-closed` se ignoran automáticamente por el filtro `--match 'v[0-9]*'` del describe, pero no añadir nuevos del mismo estilo.
- **No saltar `version:current` antes del bump.** Verifica desde qué base bumpeas — evita decidir `--major` cuando el `--minor` ya cubría.
- **No tagear sin actualizar `RELEASE_NOTES.md`.** Cada tag merece su entrada (ver "Mantenimiento de RELEASE_NOTES" abajo) — la fricción es mínima y compensa con creces para auditoría futura y para el admin dashboard que puede renderizarlo.

---

### Mantenimiento de `RELEASE_NOTES.md`

Cada release deja una entrada en `RELEASE_NOTES.md` (raíz del proyecto) en Markdown plano, pensada para que el admin dashboard la renderice tal cual y un compañero no técnico la entienda. **No es un changelog técnico**: el detalle técnico ya vive en commits, ADRs y docs internos.

**Continuo, en CADA commit (no solo al push ni al tag)**: el bloque `## Unreleased` (al principio del fichero, justo debajo de `# Release notes`) se mantiene **al día con cada commit que tenga efecto user-facing**. Al cerrar un commit funcional se añade o ajusta su bullet en la sección que corresponda (`New`/`Changes`/`Fixes`/`Notes`) dentro de `## Unreleased`, de modo que ese bloque refleja **en todo momento** lo que hay sin publicar. No se espera al push ni al tag para redactarlo: el push solo comprueba que `## Unreleased` ya cubre sus commits. La razón es que escribir la nota en caliente —con el porqué del commit aún fresco— da una entrada fiel; dejarlo "para el final" pierde matices y trazabilidad para el dashboard y la auditoría post-incidente. `## Unreleased` no lleva fecha (la fecha la fija el tag al promover).

**Promoción al taggear (`version:tag`, workflow L)**: al crear el tag, el contenido acumulado bajo `## Unreleased` se **promueve** a un bloque versionado nuevo `## vX.Y.Z — YYYY-MM-DD` (newest on top, justo debajo de `## Unreleased`), con la versión y la fecha reales del tag. Acto seguido `## Unreleased` se deja **vacío**: solo su cabecera, **sin** los subtítulos `New`/`Changes`/`Fixes`/`Notes` —esos reaparecen cuando vuelve a haber contenido—. Así, entre releases, un `## Unreleased` sin subtítulos significa literalmente "nada pendiente aún". Promover es mover el bloque y renombrar la cabecera, no reescribir: lo que ya estaba redactado en caliente pasa tal cual al bloque del tag.

**Los fixes son control de cambios, no opcional**: la regla anterior aplica **igual** a `fix(...)` que a `feat(...)`. Cada bugfix que llega a producción modifica el contrato observable del sistema y por lo tanto **tiene que aparecer en `RELEASE_NOTES.md`** — el documento es la fuente oficial de control de cambios visible para operadores y clientes. Si un fix corrige algo que el usuario notaba (incluido un 500 silencioso o un toast genérico), entra en **Fixes**. Si solo corrige código interno sin efecto observable, entra en **Notes** con una línea ("documentation refresh", "internal refactor of X with no behaviour change") para que quede el rastro. **Nunca se mergea un fix a `main` sin tocar `RELEASE_NOTES.md`**.

**Idioma**: redactar **en inglés**. El admin dashboard se sirve multi-locale y el inglés es el común para terceros, partners y clientes; las traducciones a otros idiomas se hacen aparte si procede (no entran aquí — esta nota es el documento maestro).

**Tono**:
- Lenguaje natural, frases cortas, voz activa.
- Foco en QUÉ mejora ve la persona que actualiza, no en cómo lo hicimos.
- Cero jerga técnica del proyecto: nada de nombres de servicios, modelos, endpoints, paths, IDs, columnas de BBDD, líneas de código.
- Cero datos de cliente/proveedor concretos: ni nombres de empresas, ni códigos internos, ni referencias confidenciales que el cliente no quiera leer "en público" desde el dashboard.
- Cero "marketing" inflado: dejarlo factual, sin emojis, sin "amazing", sin promesas vagas.
- Comparar con el antes solo cuando aclara ("re-importing the same file no longer reports false movements"). No para fanfarriear.
- Si un workflow cambia para el usuario, decirlo y dar la salida ("review them and fix the Excel if needed"). Si solo cambian internals, omitirlo del documento.

**Formato (densidad)**:
- Preferir **bullets cortos**. Una línea por idea; si una idea cabe en media línea, mejor.
- Permitido **uno o dos párrafos sueltos** por entrada (encabezado o "Notes") cuando dan contexto que un bullet aislado no transmite. **No abusar** — si la entrada tiene más párrafos que bullets, recortar.
- Cada bullet es una frase completa o casi; nada de listas anidadas profundas (un nivel de indent como máximo).

**Estructura por entrada**:

```markdown
## vX.Y.Z — YYYY-MM-DD

### New          ← funcionalidad nueva visible para el usuario
### Changes      ← mejoras o ajustes de comportamiento ya existente
### Fixes        ← bugs resueltos que el usuario notaba
### Notes        ← qué tener en cuenta tras actualizar (operación, breaking, deprecations)
```

Omitir secciones sin contenido. Una entrada **bien escrita ocupa pocas líneas**: si una sección crece a >8 bullets, probablemente está mezclando detalles internos — refactoriza a frases más amplias.

**Procedimiento de redacción a partir de los commits del push** (obligatorio):

Cada push trae un conjunto cerrado de commits. La entrada en `RELEASE_NOTES.md` se redacta sobre **ese conjunto exacto**, sin más y sin menos. No es opinión sobre "el sprint en general", es el reflejo fiel de lo que se está pusheando.

1. **Delimitar el alcance del push antes de redactar**:
   - Localizar el último tag o el último commit ya cubierto en `RELEASE_NOTES.md` (lo que esté más adelante).
   - Listar TODOS los commits que el push va a empujar:
     ```bash
     git log <base>..HEAD --pretty=format:"%h | %s"
     git log <base>..HEAD                          # subjects + cuerpos
     git log <base>..HEAD --stat                   # ficheros tocados
     ```
   - `<base>` = `origin/main` justo antes del push, o el último tag, lo que haya pasado más recientemente.
   - El número de commits listados es el suelo de cuántas decisiones se mencionan en la entrada: ninguno se omite por error u olvido.

2. **Leer cada commit hasta el final**:
   - El **subject** describe el "qué hicimos" en jerga técnica — sirve para clasificar, no para copiar.
   - El **cuerpo** justifica la decisión y casi siempre contiene la frase user-facing exacta que pertenece a la entrada (busca verbos como "now", "no longer", "instead of", "operator", "buyer", "user").
   - Si el cuerpo está vacío o repite el subject, asume que el commit es interno y solo entra en la entrada si su efecto se ve desde fuera.

3. **Clasificar cada commit en una sola sección**:
   - `feat(...)` → casi siempre **New**.
   - `fix(...)` con cuerpo describiendo un bug que el usuario notaba → **Fixes**. Por defecto **todo `fix(...)` entra en Fixes**; descartarlo a "interno" requiere justificación explícita (no es la opción cómoda).
   - `fix(...)` que cambia comportamiento previo aunque no era estrictamente bug, o limpia UI → **Changes**.
   - `chore(...)`, `refactor(...)`, `test(...)`, `docs(...)` puramente internos → **no entran** en la entrada **como bullet**, pero el push sigue requiriendo entrada (registrar el push entero en **Notes** con una línea: "internal refactor", "documentation refresh", etc.) cuando es el único contenido del push.
   - Excepción `docs(...)` user-visible (user manual, release notes operator-facing) → **Changes** o **Notes** según impacto.
   - **Regla anti-omisión**: si dudas entre "interno" y "Fixes", el bullet va a **Fixes**. La entrada de release notes es el control de cambios oficial y prefiere falsos positivos legibles a falsos negativos invisibles.

4. **Agrupar commits relacionados en un solo bullet**:
   - N commits sobre el mismo bloque (varios `fix(cost-audit): ...` consecutivos, varios `fix(work-orders-dialog): ...`) se redactan como **un bullet** que resume el efecto agregado para el usuario.
   - Mantener bullets atómicos cuando son independientes (un bug aislado = un bullet).
   - Regla de control: si tras agrupar la sección sigue teniendo >8 bullets, los bullets están demasiado granulares — re-agrupar.

5. **Reescribir, no copiar**:
   - Cada bullet se redacta desde cero en lenguaje natural, sin nombres de servicios, paths, modelos o IDs (ver tono arriba).
   - Cuando un commit aporta un dato concreto que ayuda a la lectura ("el cuerpo dice 'previously charged Standard regardless'"), úsalo en la entrada — los cuerpos son tu materia prima principal.

6. **Verificación de cobertura antes del push**:
   - Releer `git log <base>..HEAD --oneline` y la entrada en paralelo.
   - Por cada commit, marcar mentalmente "¿está su efecto reflejado en algún bullet, o documentado por qué no entra?". Cero commits sin pareja.
   - Si tras la cobertura faltan commits user-visible en la entrada, completarla **antes** del push.

**Anti-patrón frecuente**: redactar la entrada a partir del último commit (el más vivo en memoria) y dejar fuera los anteriores del push. Si el push tiene 27 commits, la entrada cubre los 27, no solo `dacdf959`.

**Evidencia, no memoria (regla dura)**: la entrada se redacta SIEMPRE leyendo el `git log` del rango (subjects **y cuerpos**), nunca de recuerdo de lo que "creemos" que se hizo en la sesión. La memoria de la sesión es frágil: omite commits, inventa matices y —sobre todo— **no registra los reverts**. La fuente de verdad es el log, no la conversación.
- **Detectar reverts/contradicciones dentro del propio rango**: si un commit añadió algo y otro posterior lo **revirtió** (una feature de `## Unreleased` que se deshizo antes de taggear; un cambio de comportamiento que se echó atrás; un SKU/flag que se decidió mantener tras probar a transformarlo), esa entrada **NO debe aparecer** en las release notes — se **elimina** (si el añadido era Unreleased → neto cero → no se anuncia) o se **corrige** (si lo revertido sí llegó a un release anterior → es un Fix). Verificar cada afirmación contra el **estado final** del rango, no contra el commit que la introdujo.
- **Cómo cazarlos**: `git log <base>..HEAD --oneline | grep -iE "revert|revierte|deshace"` y leer los cuerpos que digan "revert"/"mantener X"/"vuelve a". Para una entrada ya presente en `## Unreleased` que sospechas revertida, confirmar si el commit que la introdujo es ancestro del último tag (`git merge-base --is-ancestor <commit> <tag>`): si NO lo es, era Unreleased y un revert posterior la deja en neto cero → quítala.
- Esta verificación es **obligatoria** antes de promover/taggear y antes de cerrar cualquier redacción de RN: una release note que anuncia algo que ya no existe (porque se revirtió) es peor que omitirlo.

**Secuencia integrada en el workflow L**:

```bash
# 1-2 igual que el bloque "Secuencia canónica" de arriba.

# 2.5 — Recopilar lo que va en la entrada (insumo, no copia literal).
#       SIEMPRE leer también el cuerpo de los commits, no solo el subject:
#       los "qué hicimos" técnicos suelen estar en el subject, el "por
#       qué" y el impacto al usuario suelen estar en el cuerpo.
git log v0.1.0..HEAD --oneline                # subjects desde el último tag
git log v0.1.0..HEAD                          # subjects + cuerpos completos
git log v0.1.0..HEAD --stat                   # diff stats por commit (orientativo)

# 2.6 — Editar RELEASE_NOTES.md a mano EN INGLÉS y EN LENGUAJE NATURAL.
#       NO auto-generar desde commits — los mensajes son técnicos.
#       Pregúntate: "¿Qué le diría al cliente o al admin en 1 minuto?"
#       Empezar la nueva entrada ARRIBA (newest on top).

# 2.7 — git add RELEASE_NOTES.md && commit en el mismo PR/rama que los
#       cambios, ANTES de ejecutar version:tag (el tag debe apuntar a un
#       commit que ya tiene sus notas incluidas).

# 3. version:tag --release --patch|--minor|--major  como antes.
```

**Lista de chequeo antes de commitear la entrada**:
- [ ] Está en inglés y se lee natural en voz alta.
- [ ] No menciona nombres de servicios, modelos, archivos, endpoints, IDs.
- [ ] No menciona nombres de clientes, proveedores o referencias internas confidenciales.
- [ ] Cada bullet describe qué ve o experimenta el usuario, no qué hicimos en el código.
- [ ] Si un cambio es puramente interno (refactor sin efecto visible), no aparece.
- [ ] Una entrada por tag, en orden descendente, fecha = la del push del tag.

**Reglas operativas**:
- La entrada va **antes** del tag (mismo commit o uno previo). El tag apunta a un commit cuyo `RELEASE_NOTES.md` ya describe esa versión.
- Si tras el tag detectas que la entrada falta o está mal, **no reescribas la historia**: añade una "Erratum vX.Y.Z" como apéndice a la entrada original en el siguiente commit.
- Markdown estándar. Sin macros, sin frontmatter, sin HTML embebido.
- **El archivo NO lleva header de meta-instrucciones.** Las convenciones (idioma, tono, secciones, etc.) viven aquí en la skill y NUNCA dentro de `RELEASE_NOTES.md` — el dashboard renderiza ese archivo a usuarios finales y un bloque de "cómo escribir release notes" sería ruido confuso. El archivo arranca directamente con `# Release notes` y debajo la primera entrada `## vX.Y.Z — …`.

**Heurística de qué incluir según el bump**:
- `--patch` (bugfix): casi siempre **Fixes** + a veces **Notes** (si hay impacto operativo). **Changes** solo si pulimos algo visible.
- `--minor` (feature retrocompatible): **New** explícito + las secciones que apliquen.
- `--major` (breaking): **New** + obligatorio **Notes** con migración/runbook para consumers externos.

**Anti-patrones (no hacer)**:
- `"compute_batch_landed_cost is now the single source of truth..."` → renombres internos no aportan.
- `"Added /api/release-notes endpoint serving RELEASE_NOTES.md via mtime cache"` → detalle de implementación; el bullet correcto es `"Release notes are now reachable from the admin dashboard"`.
- `"Customer X's invoice format updated"` → datos de cliente fuera; usar `"Invoice format aligned with the latest accounting requirements"` si es generalizable.

**Comandos disponibles** (resumen):

```bash
./scripts/manage.sh version:current                          # solo lectura, cualquier máquina
./scripts/manage.sh version:list [N]                         # últimos N tags semver
./scripts/manage.sh version:tag --release --patch [-m "..."] # bump + push (default)
./scripts/manage.sh version:tag --release --minor [-m "..."]
./scripts/manage.sh version:tag --release --major [-m "..."]
./scripts/manage.sh version:tag --release --patch --local-only   # opt-out de push
```

**Encaje con otros workflows**:
- **Antes de A (restart dev)**: NO requiere release; A es para iterar local, GIT_DESCRIBE seguirá siendo `v0.1.0-N-g<sha>` hasta el siguiente tag.
- **Antes de un deploy al servidor**: SÍ ejecuta L para que el build remoto tenga un identificador estable. Sin L, el servidor muestra `v0.1.0-37-g<sha>` que dificulta la trazabilidad incidente↔código.
- **Después de fix crítico en producción**: ejecuta L `--patch` inmediato y avisa al deploy que rehaga `build + up`.

---

## Resumen — relación entre workflows

```
G (plan-guardian)
 │
 ├── 0. precondición: status repo limpio
 ├── 1. → ejecuta E (detect tests afectados → subset focalizado refinado)
 ├── 2. arquitecto diseña Service
 ├── 3. unit test + RUN subset (gate temprano) — D si rojo
 ├── 4. Route + RBAC (RBAC checklist 7 capas)
 ├── 5. Integration test
 ├── 6. Build + RUN módulo (gate completo) — D si rojo, max 3
 ├── 7-9. Frontend + refactor consumidores + i18n 4 locales (J si i18n)
 ├── 10. → ejecuta F (manual UI test)
 ├── 11. Docs (manual + bug tracker dual + doc 053 si aprendizaje)
 └── 12. Definition of done

A (restart dev)     ─ pre-requisito de F (manual UI), opcional standalone; incluye smoke /api/health
B (restart test)    ─ pre-requisito de C/D, opcional standalone
C (run + audit)     ─ ejecutado dentro de D (3, 4) y standalone; incluye freshness check robusto
D (regression loop) ─ invocado por G paso 3 y 6 + standalone
E (detect afectados)─ invocado por G paso 1 + standalone
F (manual UI)       ─ invocado por G paso 10 + standalone
H (migrations)      ─ standalone, auto-trigger por path
I (sprint status)   ─ standalone bajo demanda
J (i18n coherence)  ─ standalone, auto-trigger por path; G paso 9 también; locales dinámicos
K (self-check)      ─ standalone, validar adopción al copiar la skill a un proyecto
L (release/version) ─ standalone (dev local); pre-requisito de deploy al servidor (preproducción, producción)
M (self-learning)   ─ standalone, BAJO PREGUNTA al usuario; captura aprendizajes reutilizables → skill/proyecto/tracker
```

## Workflow N — Integrar main en una rama: factorías nuevas y bugs dirigidos a la rama

**Propósito**: una rama de trabajo se diseña contra el main que existía cuando se abrió. Si mientras tanto main incorpora una **factoría obligatoria** o un **invariante** nuevo (un registro, un decorador, un hook, una regla de diseño), la rama no los conoce. Compila y pasa sus tests, pero nace con una solución a medida justo donde el proyecto ya había decidido un patrón común. Nadie lo ve en el merge, porque git sólo detecta conflictos de texto, no de diseño. Este workflow convierte la integración con main en el momento en que la rama se entera de lo nuevo y lo adopta.

Hay un segundo tipo de novedad que llega por el mismo camino: **bugs detectados en la rama desde fuera de ella**. Otra sesión, una instancia levantada con esa rama o una auditoría encuentran un defecto y lo anotan en el bug tracker de main, porque es el que se mergea primero. Esas entradas llevan un campo de rama (en este proyecto, `` **Rama**: `<rama>` ``) y sólo son útiles si la rama las lee al integrar main.

**Disparo**, en cualquier dirección de la integración:
- traer main a la rama (merge o rebase);
- antes de mergear la rama a main;
- retomar una rama después de que otra haya mergeado a main.

**Pasos**:
1. **Rango.** `B=$(git merge-base HEAD origin/main)`. Lo nuevo de main es `B..origin/main`. Si la rama ya integró main antes, el rango empieza en el último main integrado.
2. **Qué trae main (documentos).** Revisa el diff del rango sobre las **fuentes de verdad del diseño**:
   - el peer doc (`CLAUDE.md`): lista de factorías vigentes y secciones marcadas como obligatorias;
   - el doc de arquitectura;
   - esta skill: invariantes y workflows nuevos.

   ```bash
   git diff "$B"..origin/main -- CLAUDE.md ARCHITECTURE.md <ruta-skill>/ | less
   git log --oneline "$B"..origin/main -- CLAUDE.md ARCHITECTURE.md <ruta-skill>/
   ```

   Anota cada factoría o invariante nuevo o modificado con su **criterio de aplicación** (la pregunta de diseño que decide si aplica; ver invariante 42).
3. **Qué trae main (código).** Tras integrar, **reindexa el grafo** (invariante 27: el árbol es otro). Localiza los símbolos de cada factoría nueva —registro, decorador, hook— para conocer su punto de uso real, no el que recuerda el doc.
3b. **Bugs dirigidos a esta rama.** En el bug tracker activo (`{{bug_tracker_active}}`) tal como queda tras integrar, busca las entradas abiertas cuyo campo de rama nombra a esta rama:

   ```bash
   grep -n "\*\*Rama\*\*: \`$(git rev-parse --abbrev-ref HEAD)\`" <bug_tracker_active>
   ```

   Cada una entra en la tabla de cierre con su estado. Las posibilidades son:
   - arreglada en la rama, con su rojo→verde; en el mismo commit la entrada se mueve al gemelo histórico (invariante 10);
   - planificada en el doc de la rama, con dueño;
   - descartada con su porqué, si ya no aplica.

   Una entrada dirigida a la rama que se queda sin tocar es justo lo que este paso existe para impedir: alguien la vio y la escribió para esta rama, y la rama la ignora.
4. **Aplicación al diseño de la rama.** Para cada factoría nueva, pasa su criterio por **todo** lo que la rama añade:
   - entidades con dirección pública;
   - textos que el usuario acepta;
   - operaciones con efecto;
   - cualquier otro criterio que declare la factoría.

   Para el inventario de lo que añade la rama usa el grafo sobre `B..HEAD`, no la memoria de la sesión. Emite una tabla:

   | Factoría nueva (main) | Criterio | Qué de la rama cae dentro | Entrada de registro / punto de uso / fila de matriz | Estado |
   |---|---|---|---|---|

   «No aplica» es un resultado válido, pero **se escribe con su porqué**: una fila ausente y una decisión no pueden ser indistinguibles.
5. **Adopción.**
   - Si la rama tiene doc de análisis o plan, actualízalo primero (el plan-guardian, workflow G, lo exige para el cierre).
   - Implementa la adopción con su ciclo rojo→verde: la fila nueva en la matriz de la factoría es el test que debe fallar antes.
   - Si la rama ya tenía una solución a medida para lo mismo, **se sustituye** por la factoría (invariante 19), no convive con ella.
6. **Cierre.** La integración no está terminada hasta que ni la tabla del paso 4 ni la lista del 3b tienen filas pendientes, o las pendientes están planificadas en el doc de la rama con dueño. El gate de cierre de la rama (invariante 41) incluye la matriz de cada factoría adoptada.

**Por qué no basta con "leer CLAUDE.md de nuevo"**: se lee buscando lo que uno ya espera encontrar. El diff del rango enseña sólo lo que cambió, que es justo lo que la rama no conoce. Y la tabla obliga a contestar la pregunta de diseño para cada pieza de la rama, en vez de concluir de un vistazo que «esto no va conmigo».

---

## Workflow M — Auto-aprendizaje bajo confirmación (self-learning)

**Idea**: la skill mejora a partir del trabajo real. Cuando durante CUALQUIER tarea emerge un aprendizaje
**reutilizable** (una gotcha, un antipatrón, una regla de factoría, una clase de bug recurrente, un gap de
proceso), **proponer capturarlo — preguntando al usuario, ANTES de escribir**. NO es automático-silencioso:
es "bajo pregunta". (Origen: el usuario pidió formalizar el modo con que ya se venían capturando aprendizajes
como los invariantes 22/23 y el paso 7 de i18n.)

**Disparo** (lo detecta el modelo por el contexto, no una frase fija): acabas de resolver algo cuya lección
serviría a un caso FUTURO. Señales típicas:
- Un fix que corrige una **clase** de error, no solo una instancia (p.ej. "el audit i18n se saltaba `t()`
  multilínea" → paso 7 de J; "hotfix no exento de red→green" → invariante 22).
- Un **antipatrón que reaparece** (fetch sin caché en el chrome que re-monta; editor lateral que no persiste
  el idioma por defecto en el switch).
- Una **regla que el usuario acaba de fijar** ("labels i18n agnósticos", "créditos: invalidar la caché tras
  mutación").
- Un **gap de cobertura/proceso** descubierto (cross-locale no detecta claves ausentes en TODOS los locales).

**Secuencia**:
1. **Formular el aprendizaje en 1 línea** (qué + por qué importa a futuro).
2. **Clasificar el DESTINO por naturaleza** (crítico — respeta la frontera agnóstico/proyecto):
   - **Agnóstico** (testing, proceso, patrón portable) → **la skill**: invariante nuevo o paso de workflow.
   - **Específico del proyecto** (arquitectura, factoría concreta, sesgo de vertical) → **peer doc del
     proyecto** (`CLAUDE.md` / `docs/analysis/…`) y/o **memoria del agente**. NUNCA a la skill (es agnóstica;
     un aprendizaje mal ubicado proyecto→skill rompe la portabilidad — ver la «Regla de redacción» de "Adopción al proyecto" en SKILL.md).
   - **Bug abierto** → **bug tracker dual** (invariante 10).
3. **Preguntar al usuario** (conciso, 1 pregunta con la propuesta YA redactada): *"Esto parece un aprendizaje
   reutilizable: «‹línea›». ¿Lo añado a ‹destino›?"* → que solo tenga que decir sí / no / ajusta.
4. **Al confirmar**, escribirlo en el destino: si es la skill, seguir la sub-secuencia de abajo; si es del
   proyecto, en su doc/memoria; si es bug, en el tracker.

**Sub-secuencia OBLIGATORIA cuando el destino es LA SKILL** (decisión usuario 2026-07-14):
1. **Redactarlo SIEMPRE con la skill `skill-creator:skill-creator`** (el experto en escritura de skills):
   cargarla ANTES de escribir y aplicar sus principios — imperativo, explicar el porqué en vez de MUSTs,
   generalizar desde el incidente (el caso concreto es motivación, no el alcance), integrarse con el estilo
   y estructura existentes (invariantes numerados, casos típicos, frases de disparo en `description` si
   procede) sin romper el frontmatter (solo `name`+`description` son claves válidas).
2. **Commit dentro del submódulo** de la skill y push a su remoto; después bumpear el puntero en el repo
   host (ambos con mensaje que cite el incidente/decisión de origen).
3. **Reinstalar la copia que carga el runtime** con el comando de manage.sh:
   `./scripts/manage.sh install:skill testing-orchestration --force` — sin este paso la sesión sigue
   leyendo la copia vieja de `.claude/skills/` y el aprendizaje no surte efecto.
4. Verificar que la copia instalada contiene el cambio (grep de una frase clave del texto nuevo).

**Guardarraíles**:
- Solo aprendizajes **genuinamente reutilizables** — no one-offs ni detalles triviales.
- **Sin spam**: si salen varios en una sesión, **agruparlos** y proponerlos juntos al cerrar el bloque.
- **El usuario manda**: si dice que no, no se escribe (queda como nota efímera de la sesión).
- La propuesta va **redactada**, no como pregunta abierta ("¿algo que aprender?") — el usuario aprueba, no diseña.

**Criterio de "hecho"**: el aprendizaje queda en su destino correcto (skill / proyecto / tracker) con el
**por qué**, o descartado explícitamente por el usuario.
