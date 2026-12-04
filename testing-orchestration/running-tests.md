# Ejecutar tests: pre-flight, flags y auditoría post-run

Parte de la skill `testing-orchestration` ([SKILL.md](SKILL.md)). Lo que hace la skill alrededor de cada `test:*` (workflows B, C, D y F): comprobaciones previas, qué flags usar y cómo auditar el run al terminar.

## Pre-flight (compartido por workflows B/C/D)

```bash
# 1. Status
./scripts/manage.sh test:status

# 2. Anti-colisión
docker ps --format '{{.Names}}' | grep -E "_test-(backend-run|stripe-cli|<sidecar>)" && \
  ./scripts/manage.sh test:clean --keep-db

# 3. Image freshness check (LA SKILL ES LA AUTORIDAD) — algoritmo robusto
# Variables de proyecto (override via env):
BACKEND_PATH="${BACKEND_PATH:-backend}"  # placeholder genérico — exportar el path real declarado en CLAUDE.md (ej. app, src, server, …)
TESTS_SUBPATH="${TESTS_SUBPATH:-tests}"   # subpath de tests dentro de BACKEND_PATH
TEST_IMG=$(docker images --format '{{.Repository}}' | grep -E 'test-backend' | head -1)

# Preferido: comparación por content hash (label de la imagen)
SRC_HASH=$(find "$BACKEND_PATH" -type f -name '*.py' \
  -not -path "$BACKEND_PATH/$TESTS_SUBPATH/*" \
  -not -path '*/__pycache__/*' \
  -not -name '*.pyc' \
  -not -name '*.egg-info*' \
  | sort | xargs sha256sum | sha256sum | cut -d' ' -f1 | head -c 16)

IMG_HASH=$(docker image inspect "$TEST_IMG" --format '{{ index .Config.Labels "src_hash" }}' 2>/dev/null)

if [ -z "$TEST_IMG" ]; then
  ./scripts/manage.sh build:test  # imagen no existe
elif [ -z "$IMG_HASH" ]; then
  # Fallback timestamp UTC explícito (compatible con builds antiguas sin label)
  IMG_TS_UTC=$(docker image inspect "$TEST_IMG" --format '{{.Created}}' 2>/dev/null)
  IMG_EPOCH=$(date -u -d "$IMG_TS_UTC" +%s 2>/dev/null)
  LATEST_SRC=$(find "$BACKEND_PATH" -type f -name '*.py' \
    -not -path "$BACKEND_PATH/$TESTS_SUBPATH/*" \
    -not -path '*/__pycache__/*' \
    -not -name '*.pyc' \
    -newermt "@$IMG_EPOCH" 2>/dev/null | head -1)
  if [ -n "$LATEST_SRC" ]; then
    echo "STALE (mtime fallback): $LATEST_SRC after build"
    ./scripts/manage.sh build:test
  fi
elif [ "$SRC_HASH" != "$IMG_HASH" ]; then
  echo "STALE (hash mismatch): src=$SRC_HASH img=$IMG_HASH"
  ./scripts/manage.sh build:test
fi
```

**Notas del algoritmo**:
- **Content hash robusto** a zonas horarias, mtimes preservados (git checkout, tarball), archivos generados (`__pycache__/`, `*.pyc`, `*.egg-info`).
- **Parametrizado** vía `BACKEND_PATH` y `TESTS_SUBPATH` env vars — funciona en cualquier layout. Consultar `CLAUDE.md` del proyecto para los valores reales; exportar antes de invocar la skill o sustituir en el frontmatter.
- Asume que `manage.sh build:test` añade `--label src_hash=<hash>` al `docker build`. Si la build no lo soporta, el fallback timestamp con epoch UTC funciona pero con falsos positivos posibles.
- Para añadir el label a tu `manage.sh`: `docker build --label src_hash=$(<el cálculo de SRC_HASH arriba>) ...`.

**Comportamiento por defecto**: rebuild silencioso si stale. Con `--no-build` explícito → avisa al usuario y pide confirmación.

## Smart run flags — matriz de decisión

**Defaults obligatorios del proyecto** (decisión del arquitecto 2026-05-27): TODO `test:*` se ejecuta con **`--no-failfast --debug`** salvo que el usuario explícitamente declare lo contrario. Razón: failfast oculta fallos múltiples y obliga a re-ejecutar; `--debug` aporta el output que la skill audita en post-run. El coste (tiempo extra y output más verboso) es aceptable frente a la falsa señal verde / información insuficiente. Aplica a `test:unit`, `test:module`, `test:api`, `test:bg`, `test:stripe`, `test:full`.

**OJO: "default del proyecto" ≠ default de `manage.sh`.** El script arranca con failfast ACTIVO; este default solo existe si el operador pasa `--no-failfast` **en cada invocación** — gates de cierre incluidos, que es justo donde más se olvida porque "solo se está verificando". Caso real (2026-09-11, gate 2c-2): el `test:unit` del gate corrió sin el flag y reportó **1 rojo**; la misma suite con `--no-failfast` destapó **44 en 9 ficheros** (un barrido mecánico del canon UoW que el corte escondía). Diagnosticarlos de uno en uno habría costado un ciclo build+run completo POR rojo; con la enumeración entera se arreglaron en una sola pasada. Regla operativa: un run cuyo propósito es MEDIR el estado (gate, baseline, barrido post-refactor) sin `--no-failfast` no es una medición — es la primera línea de una lista truncada.

| Caso | Flags propuestos (sobre los defaults) |
|------|------------------|
| Iteración rápida tras cambio puntual en un test | `--no-build` (los defaults ya incluyen `--no-failfast --debug`) |
| Run INTERMEDIO de un bloque en desarrollo (invariante 44) | lista ajustada por nombre: `test:module <fichero>` / `-k "<nombres>"` + `--no-build` si solo cambiaron tests; las familias completas quedan para el gate de cierre |
| Validación pre-PR de un módulo | `-c` (coverage) sobre defaults |
| Debug de regresión confusa | defaults (`--no-failfast --debug` ya cubren) |
| Suite completa pre-merge | `test:full -c` con defaults |
| Repro de un solo test | `test:module <mod> -k "<expr>" --no-build` con defaults |
| Tras cambio de deps | `--no-cache` obligatorio |
| Tras cambio de modelos | rebuild + `validate_migrations.sh` antes |
| Override del default (failfast on) | usuario debe declarar explícitamente — la skill avisa |

La skill propone los flags óptimos por caso sobre los defaults; el usuario puede overridearlos. Sin override, defaults de la matriz.

## Post-run audit (compartido por C/D/F)

```bash
RUN_DIR=$(ls -td logs/test_runs/*/ | head -1)
echo "Auditing: $RUN_DIR"

# 1. summary.log — verdict por fase
cat "${RUN_DIR}summary.log"

# 2. backend.log — errores significativos
grep -nE "PASSED|FAILED|ERROR|CRITICAL|InternalError|OperationalError|psycopg2" \
  "${RUN_DIR}backend.log" | head -30

# 3. backend_heavy.log si phase 2 corrió
[ -f "${RUN_DIR}backend_heavy.log" ] && \
  grep -nE "FAILED|ERROR" "${RUN_DIR}backend_heavy.log" | head -20

# 4. db_test.log — arranque limpio
[ -f "${RUN_DIR}db_test.log" ] && \
  grep -nE "FATAL|deadlock|database system is ready" "${RUN_DIR}db_test.log" | head -10

# 5. stripe_cli.log — sidecar errors (solo proyectos con Stripe)
[ -f "${RUN_DIR}stripe_cli.log" ] && \
  grep -nE "\[ERROR\]|5[0-9]{2}|refused|timeout|no such host" "${RUN_DIR}stripe_cli.log" | head -20
```

**Veredicto al usuario**:
- Resumen pytest (PASS/FAIL/SKIP por fase).
- Path del run dir.
- Lista de errores significativos con `file:line`.
- Bloque cobertura: `[OK]` (presente con contenido) / `[N/A]` (contenedor no levantado, justificado) / `[DISCREPANCIA]` (exigible pero ausente).

**Política frente a DISCREPANCIA**: la skill **no declara verde** un run con discrepancia exigible. Acción:
1. Reportar la discrepancia al usuario con hipótesis (fallo de captura, container no arrancó, bug en harvest_logs).
2. Proponer re-run con `--build` forzado o investigación de harness.
3. Si el usuario decide aceptar la discrepancia (run "amarillo" pragmático), documentar override explícito en el reporte.

Detalle completo del protocolo: ver [audit.md](audit.md).
