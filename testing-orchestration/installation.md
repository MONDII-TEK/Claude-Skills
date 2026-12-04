# Instalación de la skill y scripts del proyecto

Parte de la skill `testing-orchestration` ([SKILL.md](SKILL.md)).

## Instalación de la skill en Claude Code

La skill vive en `skills/testing-orchestration/` del repo (artefacto distribuible vía git). Para que **Claude Code la auto-descubra** debe estar también en `.claude/skills/<name>/` (path canónico oficial). Recomendado:

```bash
./scripts/manage.sh install:skill testing-orchestration            # copia (default, runtime-portable)
./scripts/manage.sh install:skill testing-orchestration --force    # refresca copia tras editar fuente
./scripts/manage.sh install:skill testing-orchestration --symlink  # opt-in: symlink (cero drift, dev iterativo)
./scripts/manage.sh uninstall:skill testing-orchestration          # elimina symlink/copia (rm -rf de la copia)
./scripts/manage.sh skills:list                                     # lista qué hay disponible vs instalado
./scripts/manage.sh skills:sync-scripts                             # tras editar manage.sh/mt.sh, sincroniza la copia adjunta
```

**Copia por defecto** (decisión del arquitecto, ver doc 060 §11 + revisión 2026-04-28):
- `.claude/skills/testing-orchestration/` = copia recursiva del directorio fuente.
- Portable: no depende de la ruta absoluta del repo en disco.
- Robusto frente a runtimes que indexan `.claude/skills/` sin resolver symlinks de forma fiable (cold-start indexer detectaba el symlink tarde).
- **Trade-off**: tras editar la skill en `skills/`, hay que `install:skill <name> --force` para refrescar la copia (o `skills:sync-scripts` si solo cambiaste scripts adjuntos).

**Symlink opt-in (`--symlink`)**:
- Útil cuando la skill está en heavy iteration y se quiere evitar el reinstall manual.
- Cero drift entre la versión versionada en git y lo que Claude Code carga.
- Caveat Windows: symlinks requieren developer mode.
- Caveat runtime: si la skill no aparece tras `install`, prueba con copia en su lugar.

**Override del target dir**: por defecto `.claude/skills/` del repo. Para instalar a nivel usuario (todos los proyectos del mismo user) o a un path custom, exportar antes:
```bash
CLAUDE_SKILLS_DIR=$HOME/.claude/skills ./scripts/manage.sh install:skill testing-orchestration
```

**Restart de sesión Claude Code**: tras la primera `install:skill` (cuando `.claude/skills/` se crea por primera vez), reiniciar Claude Code es **obligatorio** per docs oficiales. Tras instalaciones posteriores, el restart suele ser opcional.

## Scripts del proyecto que la skill referencia (NO los bundlea)

La skill **no copia** scripts del proyecto — los **referencia** por su ruta del repo
(`./scripts/...`) en todos sus docs. Antes traía copias (manage.sh, mt.sh, validate_migrations.sh,
stripe_heavy_collect.py) + un pre-commit hook de sincronización; se eliminaron por causar
drift constante y ensuciar el submódulo. La skill es ahora solo docs.

Scripts esperados en el proyecto destino (la skill los invoca por su ruta del repo):
- `./scripts/manage.sh` — orquestador (entry point; **obligatorio**).
- `./scripts/mt.sh` — **opcional**: middleware de manual tests (solo proyectos con billing externo).
- `./scripts/validate_migrations.sh` — validador Alembic (workflow H; parametrizable via `MIGRATIONS_DIR`).
- `./scripts/stripe_heavy_collect.py` (o equivalente) — collector pytest por marker (fases stripe heavy).

Al adoptar la skill en otro proyecto, esos scripts deben existir en su `scripts/` (o adaptar los
nombres en los docs). No hay copias en la skill ni hook de sincronización que mantener.
