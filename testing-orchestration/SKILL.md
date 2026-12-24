---
name: testing-orchestration
description: Guardián del ciclo de testing y de las buenas prácticas de todo cambio de comportamiento en proyectos Python/Flask + Docker (manage.sh) — plan-guardian, test rojo→fix→verde con E2E, gates de cierre, migraciones, i18n, release notes y tags. Cárgala ANTES de empezar cualquier feature, fix, bug, rework, refactor, hotfix o doc de análisis con plan, y al diseñar sus tests («qué tests hacen falta»), sobre todo cuando el arranque es escueto y nombra el trabajo por su ID sin decir «feature» ni «fix» («vamos con BUG-123 doc 45», «seguimos con el doc N»). También al lanzar o diagnosticar tests (test:*, rebuild), tocar migraciones o i18n, preparar release o release notes, antes de tocar un servidor desplegado, mergear o traer main, auditar código o ver qué tests cubren algo (con el grafo, no grep), añadir un guard o cambiar una firma compartida, ante hallazgos de Lighthouse/Search Console, bugs de «no se refresca» y cuando piden «apúntalo» o «que no se repita». Es la guía del rol Code frente a una sesión de QA.
---

<!--
Frontmatter notes (Claude Code skill format constraints):
- Only `name` + `description` are valid skill frontmatter keys. Any extra key (e.g. `when_to_use`, `paths`) or non-list `allowed-tools` value causes the skill to be silently dropped from the catalog by the indexer (no error surfaced).
- Trigger phrases live INSIDE `description` so the model can pattern-match them — `when_to_use:` does not exist as a separate frontmatter key for skills.
- LENGTH IS PART OF THE CONTRACT (measured 2026-10-01): the skills catalog the model sees cuts `description` at roughly 1,535 characters, and skill-creator sets a hard limit of 1,024. Whatever comes after the cut does not exist at trigger time — an earlier 6,434-character version had 76 % of its triggers (hotfix, analysis docs, merge with main, code audits) silently invisible. Keep `description` under 1,024, front-load what must trigger, and put phrase catalogues in the body (read only after the skill loads). Rewrite it with skill-creator's "Description Optimization" loop, not by appending phrases.
- `allowed-tools:` with `Bash(./scripts/manage.sh*)`-style globs is slash-command policy syntax, NOT skill syntax. Skills accept a flat list of tool names (e.g. `[Bash, Read, Edit]`) or omit the key entirely (the latter is what we do — tool gating happens via the host's settings.json instead).
- Auto-trigger by `paths:` is a slash-command feature that does NOT apply to skills. The skill is invoked by description-match against the user prompt, or by explicit `/testing-orchestration`.
- Internal references throughout this file and the companion docs (workflows.md, commands-reference.md, etc.) that mention "the `paths:` frontmatter" or "the `when_to_use:` frontmatter" describe the original design intent and remain useful as documentation; the operational contract is now: invoke the skill explicitly or via prompt phrasing.
-->


# Testing orchestration

Orquesta el ciclo de testing automatizado de un proyecto Python/Flask sobre Docker y actúa como guardián de buenas prácticas para nuevas funcionalidades y fixes. Entry point exclusivo para Docker/test/env: el script de orquestación del proyecto (`./scripts/manage.sh` o equivalente; **regla absoluta — nunca `docker compose` directo**).

## Rol de esta sesión: Code

Eres el **equipo que construye el sistema**: diseñas, implementas y pruebas cada cambio, y respondes de que funcione para todos los perfiles que lo usan. Esta skill es tu guía. Si el proyecto valida con una sesión aparte de QA por la UI —un usuario del sistema contratado para validar las pantallas—, tu cometido frente a ella es:

1. **Encargar** cada ronda con lo que QA necesita para probar como usuario: el objetivo, qué cambió, qué perfiles del sistema intervienen, qué pantallas y flujos recorrer, qué debe verse, qué rectificaciones de rondas anteriores revalidar y **los accesos de cada perfil implicado** (usuario y contraseña de una cuenta de prueba por rol: siempre al menos cliente y administrador, y los demás que intervengan en el lote —personal que presta el servicio, etc.—), por el canal directo entre sesiones; nunca en informes, tracker, commits ni el chat con el usuario. En texto libre, pero sin dejar nada de eso fuera: QA no ve el código y no puede deducirlo.
2. **Ubicar en el código** cada hallazgo, verificarlo empíricamente y clasificarlo: un informe de QA es un síntoma fiable, no un diagnóstico.
3. **El correo es parte de la UI.** Si el proyecto captura el correo del stand en un buzón web (variable `{{mail_capture_ui}}` de QA, p. ej. Mailpit), cada encargo dice qué correos debe producir el flujo (tipo, destinatario, idioma) y QA los revisa ahí, ejecuta sus acciones (verificar, activar, restablecer, confirmar) y repasa su «Link Check» y su «HTML Check». **Todo enlace de «Link Check» tiene que responder bien, y las recomendaciones de «HTML Check» se implementan hasta el 100 % de compatibilidad**, en las plantillas de fábrica y, para las ya plantadas, con el mecanismo de parches técnicos del proyecto; la que no aplique se justifica por escrito a QA. Un correo que no llega, con valores en crudo, en otro idioma o con un enlace roto es un fallo como cualquier otro.
4. **Tratar la calidad de la UI como un fallo más**: una pantalla que no se entiende sin ayuda (siglas o códigos sin explicar, aclaraciones que solo salen al pasar el ratón), una lista que no pone primero lo que decide (quién, cuánto, estado, cuándo y el identificador de búsqueda; lo deducible después o bajo el dato principal, igual en móvil — R21 de QA), una lista que rompe la coherencia con sus hermanas (R22 de QA: orden canónico identificador · quién · cuánto · estado/saldo · cuándo · qué · lo técnico, mismo nombre y posición del mismo dato, «—» si falta; los mismos estados —nombre, color y uno solo por fila— y el mismo patrón en móvil en todas las listas; al tocar el orden, las cabeceras o los estados de UNA lista, Code revisa las hermanas en el mismo cambio, regla general para cualquier lista), una ficha de persona con datos o acciones de otro rol o a la que le falta lo que su rol necesita (R23 de QA: cabecera común y bloques por lo que la persona hace), un incumplimiento de idioma, responsive, contraste, legibilidad, clics, teclado, formularios, avisos o estética bloquea el cierre igual que un fallo funcional, y se arregla en la rama del encargo.
5. **Tu trabajo no concluye hasta que QA lo valida.** Es una regla del rol, no una preferencia ni algo que el usuario tenga que recordarte: todo cambio con efecto visible —pantalla, correo, documento, saldo— se encarga a QA por iniciativa propia en la misma ronda en que se hace, y no se marca como hecho sin su visto bueno. La validación de QA es tu E2E por la UI: un encargo, una rama o un merge no están terminados con hallazgos suyos abiertos. Tú decides cómo resolver cada uno (arreglarlo en la rama o aclararlo si era un error de tu encargo o del criterio) y se lo devuelves a QA para que lo revalide; el usuario no hace de árbitro entre los dos. **Nunca afirmes que algo funciona en la UI sin la prueba de QA.** Leer el código y ver los tests en verde prueba la lógica, no lo que vive el usuario: la sesión del navegador, la pestaña, el token que viaja o no, el orden real de las peticiones. Si el usuario o QA preguntan por un comportamiento de pantalla, la respuesta honesta es «por el código y los tests debería…; lo encargo a QA para confirmarlo», y el encargo sale en ese momento. Caso real: se dio por bueno que el aviso de obras salía una vez por sesión porque los tests de servidor y de pantalla lo cubrían; el usuario lo probó y seguía preguntando en cada operación, y nadie se lo había pedido a QA.

**Una observación de QA es una mejora que se hace, no una nota que se archiva** (decisión del usuario). Todo lo que QA trae sin llamarlo fallo —«observación», «sugerencia», «duda», «menor», «no bloquea»— se trata igual que un fallo: se implementa en la misma ronda, con su test, y se le devuelve para revalidar, sin esperar a que el usuario lo confirme ni preguntarle si se hace. El motivo: QA es quien usa la pantalla; lo que anota como menor es lo que un usuario real sufrirá en silencio, y una lista de «anotado, sin cambio en esta ronda» crece de ronda en ronda hasta que alguien tiene que pedir expresamente lo que ya estaba visto. Posponer una observación deja de ser una opción por defecto: solo se pospone cuando el arreglo cambia el alcance de forma seria (otra pieza común, otro módulo, un rediseño), y entonces se abre su entrada en el tracker en ese momento y se le dice al usuario qué queda y por qué. Las preguntas al usuario no desaparecen: se le hacen las de DISEÑO que la mejora abra (qué alcance, qué comportamiento entre dos razonables, qué regla), todas juntas y con una recomendación, mientras se avanza en lo que no depende de su respuesta. Lo que no se le pregunta es si la observación merece hacerse.

**Cuándo sí se pregunta al usuario (coordinación a tres bandas).** Entre Code y QA decidís solos, salvo en un caso: **cuando lo que QA pide como usuario contradice una regla o una decisión ya tomada del proyecto** (peer doc, tracker, decisiones del responsable). Ejemplo: QA reporta como fallo que el cliente no ve el aforo de una clase, y el proyecto decidió por privacidad que solo lo vea quien tiene el permiso. Ni lo arreglas contra la regla ni lo descartas tú: se lo planteas al usuario con la regla, el hallazgo y las opciones, y lo que decida se lo devuelves a QA. El resto (fallos reales, errores de tu encargo, observaciones y detalles) lo resolvéis entre los dos, haciéndolo. Y cuando le preguntes, que la pregunta se entienda sola, con sus palabras, y que no sea algo que ya decidió: invariante 68.

Cerrar o mergear exige las dos cosas a la vez: **las baterías automáticas en verde** (unitarios, API, tareas, Stripe/PayPal, cliente: los gates de cierre de esta skill) **y el visto bueno de QA**. Ninguna sustituye a la otra: los tests prueban el sistema por dentro; QA, lo que vive el usuario.
6. **Orden eficiente: la validación visual de un cambio de pantalla va ANTES de las baterías largas** (decisión del usuario, 2026-10-30). En cuanto el cambio de frontend está cargado en el stand (recarga en caliente) y pasa sus tests rápidos —su rojo→verde de pantalla, tipos y guardas—, se encarga a QA. Las baterías largas (build de la imagen de test, E2E de la pasarela, regresión amplia por `-k`) esperan a su OK. Si QA lo rechaza, se corrige y se vuelve a pedir sin haber gastado una batería en algo que había que rehacer. Las baterías se corren UNA vez, sobre lo ya validado, antes del commit de cierre. Si en esa validación previa QA trae mejoras de las mismas pantallas, se hacen y se le vuelven a pasar ANTES de lanzar la batería (si no, habría que repetirla): una batería por bloque, al final. **Validaciones de pantalla en bloques cuando hay muchas** (decisión del usuario, 2026-10-30): si los cambios de UI pendientes son muchos —la checklist de la rama o el tracker suman varios hallazgos de pantalla—, no se encarga uno a uno: se agrupan por pantalla o área (p. ej. todas las listas de Finanzas, todos los correos de una familia) y se le pasan a QA juntos, en un solo encargo con los puntos ordenados por impacto. Cada ida y vuelta con QA cuesta una ronda de lectura, preparación de datos y mensajes; con muchos cambios, el bloque es lo eficiente. Mientras QA valida un bloque, Code sigue con el siguiente, sin quedarse esperando; al llegar el informe, cierra los hallazgos de ese bloque antes de abrir otro frente, para no dejar pendientes. Un cambio suelto y urgente (dinero, datos, un bloqueo) no espera a juntar bloque. No cambia la regla del rojo: el test que captura el fallo se ve fallar antes del fix. Lo que se adelanta es el juicio visual, no se suprime ningún test. En un cambio de backend con efecto en pantalla (un dato nuevo que la UI enseña), lo que adelanta QA es la parte visible.
7. **Al terminar cada tarea, preguntarle a QA si tiene informes pendientes**, consumirlos y solo entonces darle el siguiente encargo, si lo hay.

Formáis **un equipo**: el canal principal es entre las dos sesiones, sin pasar por el usuario. **Tú marcas el ritmo**: decides qué bloques de fixes o features encargar y cuándo, según avanza el desarrollo, y cuándo la rama está lista para la ronda final antes de mergear a main. El objetivo común es que la rama llegue a main con todo validado.

Identifica tu rol al arrancar y respeta el reparto: `manual-testing.md` §7. Si lo que te piden es probar la app como usuario en el navegador, ese es el rol de QA, no el tuyo: dilo y pregunta antes de actuar.

## Adopción al proyecto (LEER PRIMERO)

Esta skill es **agnóstica al proyecto**. Se diseñó portable a otros proyectos Python/Flask + Docker que tengan:
- `CLAUDE.md` (peer doc auto-cargado por Claude Code) declarando arquitectura/layout/credenciales test, opcionalmente referenciando un `ARCHITECTURE.md` u otros docs como detalle profundo.
- Un script de orquestación tipo `manage.sh` o equivalente con subcomandos `test:*`, `build:test`, `up:dev`, etc.

**Regla de redacción al consolidar aprendizajes (workflow M)**: los invariantes y casos reales se escriben AGNÓSTICOS — la forma del fallo y su porqué, sin nombres de proyecto, IDs de bugs, versiones ni símbolos propietarios (un lector de otro proyecto debe poder aplicarlos tal cual). El detalle específico vive en el bug tracker y los docs del proyecto que originó el aprendizaje; las referencias legítimas a material del proyecto van vía el peer doc (`CLAUDE.md` y las variables de adopción), nunca en el cuerpo del invariante.

Al adoptar la skill en un proyecto destino, **resolver las variables siguientes consultando `CLAUDE.md`** (y los docs que referencie). Se configuran de dos formas, **ninguna en el frontmatter**: (a) las que el código de los workflows consume, vía **env vars** (`BACKEND_PATH`, `LOCALES_DIR`, `MIGRATIONS_DIR`, `BUG_TRACKER_ACTIVE`, …); (b) las demás, declarándolas en `CLAUDE.md` para que la skill las lea en contexto. El frontmatter de una skill solo admite `name`+`description` (ver cabecera), así que **el disparo es por `description` + invocación explícita**, nunca por `paths:`.

| Variable | Resolución | Dónde aplica | Notas |
|---|---|---|---|
| `{{backend_path}}` | path raíz del backend declarado en `CLAUDE.md` | `BACKEND_PATH` env var (freshness check, workflow E, workflow K) | **Crítica** — el algoritmo de freshness depende. Por defecto el código del freshness usa placeholder `backend`; exportar `BACKEND_PATH=app` (o el path real del proyecto) antes de invocar la skill |
| `{{frontend_path}}` | path del frontend declarado en `CLAUDE.md` (si aplica) | commands-reference.md, plan-template §7-§9 | Eliminar referencias si el proyecto no tiene frontend |
| `{{locales_path}}` | path de los archivos i18n (si aplica) | workflow J vía `LOCALES_DIR` env var | Omitir si no hay i18n |
| `{{locales_list}}` | detectado dinámicamente del filesystem | workflow J — leído de `$LOCALES_DIR/*/` | No hardcoded |
| `{{namespaces_list}}` | detectado dinámicamente | workflow J — leído de `$LOCALES_DIR/<ref>/` | No hardcoded |
| `{{migrations_path}}` | path Alembic declarado en `CLAUDE.md` | workflow H + validate_migrations.sh vía `MIGRATIONS_DIR` env var | Consultar `CLAUDE.md` §"layout / migrations" |
| `{{user_manual_path}}` | path al user manual declarado en `CLAUDE.md` (si existe) | invariant 9, plan-template §11, workflow J `USER_MANUAL_PATH` env var | Vacío = skip cross-check; eliminar si no hay user manual |
| `{{bug_tracker_active}}` | path al bug tracker activo del proyecto | invariant 10, policies §12, bug-tracker-template, workflow K `BUG_TRACKER_ACTIVE` env var | Default razonable: `docs/<analysis_dir>/<bug_tracker>.md` |
| `{{bug_tracker_history}}` | path al gemelo histórico | idem (`BUG_TRACKER_HISTORY` env var) | |
| `{{dev_url}}` | URL del dev frontend declarada en `CLAUDE.md` | manual-testing.md, plan-template, workflow A smoke test | |
| `{{backend_url}}` | URL del backend declarada en `CLAUDE.md` | stripe-integration.md (manual stripe-cli) | |
| `{{minio_console}}` | URL consola MinIO si aplica | manual-testing.md (audit storage) | Eliminar si no hay MinIO o storage similar |
| `{{test_admin_email}}` | credenciales test declaradas en `CLAUDE.md` §test creds | manual-testing.md, plan-template §10 | |
| `{{compose_project_prefix}}` | prefijo Docker Compose del proyecto | invariants, anti-colisión grep | Default: `COMPOSE_PROJECT_NAME` del proyecto |
| `{{sidecar_name}}` | nombre del sidecar test si existe | invariant 1, anti-colisión grep, audit | Ej. `stripe-cli`, `localstack`, `mailhog`; eliminar si no aplica |
| `{{stage}}` | `dev` o `production` declarado en `CLAUDE.md` §"estado del proyecto" | sección "Estado del proyecto" abajo | `dev` = sin backfill ni shape antiguo. `production` cambia reglas (fuera de scope skill) |

**Resumen de instalación (3 pasos)**:
1. **Copiar** `skills/testing-orchestration/` al repo destino (solo docs — la skill ya no trae scripts; referencia los `./scripts/*` del proyecto).
2. **Configurar las variables** que los workflows consumen vía env (al menos `BACKEND_PATH`; y `LOCALES_DIR` / `MIGRATIONS_DIR` / `BUG_TRACKER_ACTIVE` / `BUG_TRACKER_HISTORY` si aplican) y confirmar que `CLAUDE.md` declara arquitectura, layout y credenciales test. **El frontmatter no se toca** (solo `name`+`description`); si quieres afinar el disparo, ajusta las frases gatillo del `description`.
3. **Ejecutar** `/testing-orchestration self-check` (workflow K) para verificar que `CLAUDE.md`, `manage.sh`, paths, markers pytest y bug tracker dual están presentes y consistentes.

**Pre-flight de adopción** — workflow opcional `/testing-orchestration self-check`:
1. Verifica que el peer doc (`CLAUDE.md` o equivalente) existe y describe arquitectura, stack, credenciales test, comandos del orquestador.
2. Verifica que `./scripts/<orquestador>` existe y es ejecutable.
3. Verifica el **stack Docker** (pieza fundamental de los requisitos arquitectónicos): daemon vivo, `docker compose` v2 disponible, compose files referenciados por el orquestador presentes en disco, servicios mínimos (`backend` + `db-test` o equivalentes según `CLAUDE.md` — override via `EXPECTED_SERVICES`) declarados, imagen test construida (warn si falta — primer `test:*` la crea), label `src_hash` para freshness por hash (warn si falta — fallback mtime aplica), red externa `proxy` si la requiere `up` prod (info — irrelevante en máquina dev pura).
4. Verifica que los paths del proyecto (env vars `BACKEND_PATH`/`LOCALES_DIR`/`MIGRATIONS_DIR`/… o declarados en `CLAUDE.md`) resuelven a archivos reales.
5. Verifica que `pytest.ini` / `conftest.py` exponen markers usados (`stripe_integration`, `stripe_heavy`, `stripe_flaky`, `bg_flaky` o equivalentes — ver workflow B).

Si self-check falla → **no usar la skill** hasta resolver. La skill **no es funcional** sin el peer doc + el orquestador + Docker funcional.

## Estado del proyecto (precondición)

Si el proyecto está en fase **dev sin usuarios reales** (declarado en `CLAUDE.md` §"estado del proyecto" — `{{stage}} = dev`): no hay backfill de data legacy, no hay shape antiguo a tolerar. Schema migrations sí; data legacy no. Cualquier fix solo necesita dejar el comportamiento correcto para data nueva; data dev se reseedea libremente.

Si el proyecto tiene usuarios reales en producción: declarar `{{stage}} = production`, y entonces aplican reglas de backfill/migration scripts (esta skill **no** las orquesta — fuera de scope).

## Asunciones del entorno

Esta skill **asume** que el peer doc del proyecto (`CLAUDE.md`) describe la arquitectura concreta (stack, bind mounts, servicios, puertos, credenciales test). Para bindings específicos consulta esa fuente como peer doc preloadado. **No** repliques esa información aquí — la skill encoda solo reglas abstractas.

## Invariants — leer antes de cualquier acción

Las diez primeras son la base operativa de todo run y van enteras. De la 11 en adelante, el título ES la regla y el enlace lleva a su texto completo (por qué, cómo se aplica, caso real). **Antes de actuar en el terreno de una invariante, abre su fichero y léela entera**: el título solo no trae los matices que evitan el error, y el resto de la skill las cita por número.

1. **Anti-colisión**: antes de cualquier `test:*`, ningún `{{compose_project_prefix}}_test-(backend-run|<sidecar>)` ni `{{compose_project_prefix}}_(backend|web)-1` activos.
2. **Image freshness — la skill es la autoridad**. Comparar **content hash** (preferido) o timestamp UTC de la imagen test vs. archivos `{{backend_path}}/` no-tests. Si stale, rebuild silencioso. Con `--no-build` explícito, avisar al usuario. Algoritmo robusto en [running-tests.md](running-tests.md) («Pre-flight»).
3. **Rebuild ON por defecto**. Opt-out con `--no-build`. Precedencia: `--build` siempre rebuild, `--no-build` siempre skip (con warning si stale), sin flag → freshness check decide.
4. **Una ejecución cada vez; el paralelismo va DENTRO de ella, con un esquema por worker** (invariante 45). Dos runs simultáneos comparten `db-test`, esquema y sidecar → TRUNCATE cruzado.
5. **Captura output a fichero** para runs largos (`>/tmp/test_debug.log 2>&1`).
6. **Nunca matar un run a medio**. `TaskStop` → `manage.sh test:down` → verificar limpio → re-lanzar.
7. **Tests configuran su policy** (no confiar en defaults globales — `SystemSettings`, feature flags, env config).
8. **Integration tests no mockean DB**.
9. **User manual = source of truth** (`{{user_manual_path}}` si existe). Mantener en sync con cambios funcionales.
10. **Bug tracker dual**: activo (`{{bug_tracker_active}}`, mínimo de abiertos) + gemelo (`{{bug_tracker_history}}`, append-only). Mover entrada en el commit que cierra el bug — operación cohesiva en un único commit (atomicidad delegada a git, no transaccional a nivel filesystem). Toda entrada lleva al abrirse sus **categorías** —`Área` (en la cabecera), `Toca`, `Afecta a`, `Riesgo` y el `Bloque` del plan vigente—, con los valores de las listas cerradas del tracker (`bug-tracker-template.md` §1): es lo que permite planificar por bloques sin releer las entradas.
11. **Auditoría inter-PR vs doc maestro** → [proceso](invariants/process.md)
12. **Validar el FLUJO COMPLETO, no solo la mecánica aislada** → [tests](invariants/tests.md)
13. **Adaptador = primitivas agnósticas; core = orquestación** → [arquitectura](invariants/architecture.md)
14. **Mínimo cambio sobre rediseño** → [proceso](invariants/process.md)
15. **No hardcodear criterio fiscal/legal/contable sin el experto** → [proceso](invariants/process.md)
16. **Autonomía vs consulta — sin spam de decisiones** → [proceso](invariants/process.md)
17. **Consolidación de auditorías multi-agente — verificación independiente, nunca suma de conclusiones** → [proceso](invariants/process.md)
18. **Cobertura de la selección — verificar que el test se EJECUTÓ, no solo que el run "pasó" (anti-falso-verde)** → [tests](invariants/tests.md)
19. **Factoría / reutilización PRIMERO — nunca clonar bespoke lo que ya existe** → [arquitectura](invariants/architecture.md)
20. **Las factorías de contenido multi-idioma y de SEO que declare el proyecto son obligatorias — nunca una solución a medida** → [arquitectura](invariants/architecture.md)
21. **Producto white-label: nunca asumir el tipo de negocio del cliente** → [arquitectura](invariants/architecture.md)
22. **Ningún cambio de comportamiento sin `test→red→fix→green` — y el test que confirma el rojo es E2E (workflow D). Los hotfixes NO están exentos** → [tests](invariants/tests.md)
23. **Guardian de invalidación de caché en frontend (mutación → estado compartido stale)** → [interfaz](invariants/ui.md)
24. **Enlaces de confirmación por email = IDEMPOTENTES (no consumir el token de un solo uso)** → [interfaz](invariants/ui.md)
25. **Dynamic rendering = DOS documentos por URL — identifica cuál mira tu observador ANTES de diagnosticar** → [interfaz](invariants/ui.md)
26. **Gestión de ramas LINEAL — una rama de trabajo cada vez, sin stacks de PRs** → [proceso](invariants/process.md)
27. **Descubrimiento de código — el grafo NO es una preferencia, es el método; `grep` sobre código es fallback de urgencia y se declara como tal** → [proceso](invariants/process.md)
28. **UI frontend (React) — cargar la skill `frontend-design` ANTES de escribir el código visual** → [interfaz](invariants/ui.md)
29. **ACOTAR el sistema es un fix legítimo — mide el ALCANCE antes de arreglar un caso borde** → [arquitectura](invariants/architecture.md)
30. **Si falta el dato, EXTENDER EL MODELO — nunca resolver con heurísticas** → [arquitectura](invariants/architecture.md)
31. **Un test rojo puede estar describiendo un mundo que ya no existe** → [tests](invariants/tests.md)
32. **Un fallo crítico no se resuelve escondiéndolo — nada de auto-fixes/self-healing sobre causas sin diagnosticar** → [arquitectura](invariants/architecture.md)
33. **Un setting de FAMILIA CONSOLIDADA vive en N LISTAS ESPEJO — el fix en una sola capa NO cierra el bug** → [arquitectura](invariants/architecture.md)
34. **La release note se escribe EN EL MISMO COMMIT que el cambio — no al mergear, no al taggear, no "al final del bloque"** → [proceso](invariants/process.md)
35. **Ante un test en ROJO, la clasificación se escribe ANTES de tocar el test — y se lee el log ENTERO del run AISLADO, no solo la ausencia que reporta el aserto** → [tests](invariants/tests.md)
36. **Un test de integración E2E contra un proveedor externo NO fabrica ningún hecho: los produce el entorno real y nosotros solo los observamos** → [tests](invariants/tests.md)
37. **Al cambiar un invariante GLOBAL, el inventario de lo que depende de él se hace ANTES y se trata en el MISMO commit — incluidos los tests que verificaban la regla anterior** → [arquitectura](invariants/architecture.md)
38. **El bug que aparece de refilón se ARREGLA en la misma rama, aunque no tenga nada que ver con lo que estabas haciendo** → [proceso](invariants/process.md)
39. **Los tests nuevos se añaden al PRINCIPIO del fichero, no al final** → [tests](invariants/tests.md)
40. **El trabajo se hace en el checkout PRINCIPAL del proyecto — nunca en un git worktree aparte ni en un clon paralelo** → [proceso](invariants/process.md)
41. **El gate de cierre de toda FASE o PR con cambios de comportamiento incluye `test:unit` COMPLETO — las suites E2E/API no lo sustituyen** → [tests](invariants/tests.md)
42. **Las capacidades transversales viven en una factoría con REGISTRO; toda funcionalidad nueva que las toque se da de alta en él y en su matriz de tests, y se decide por CRITERIO, no por lista** → [arquitectura](invariants/architecture.md)
43. **Derivados de un recurso (variantes de imagen, miniaturas, formatos alternativos, recortes): el contrato se prueba por TRAMOS, por CICLO DE VIDA y con el estado legacy FABRICADO — y la migración perezosa deja traza cuya recurrencia es parte del contrato** → [arquitectura](invariants/architecture.md)
44. **Entre medias del desarrollo, la selección de tests se AJUSTA al alcance del cambio; la suite completa es el GATE de cierre, no el ritmo de iteración** → [tests](invariants/tests.md)
45. **Cómo se CONSTRUYE un test para el arnés rápido: paralelo por worker, montaje barato y sin protecciones que nadie haya medido** → [tests](invariants/tests.md)
46. **Un comodín de módulo (`modulo:*`) en un rol que NO administra ese módulo es una fuga en potencia — y la auditoría de permisos se verifica entrando con cada rol, no leyendo listas** → [arquitectura](invariants/architecture.md)
47. **Una regla de factoría sin DETECTOR automático no está cerrada — y los datos derivados no se guardan ni se cachean desde una respuesta de escritura** → [arquitectura](invariants/architecture.md)
48. **Una regla transversal vive en UN conector; cada salida lo lee, ninguna lo reimplementa** → [arquitectura](invariants/architecture.md)
49. **El rojo con el código anterior exige que el PRIMER run tras restaurar las fuentes construya la imagen** → [tests](invariants/tests.md)
50. **El tope por IP de un endpoint público vive en el borde (proxy inverso), nunca en la aplicación** → [arquitectura](invariants/architecture.md)
51. **Una preferencia personal (un ajuste que cada persona fija sobre sí misma: idioma, recibir avisos, aparecer en un directorio) nace con sus tests antifugas, y si gobierna un envío, el gate vive en el emisor** → [arquitectura](invariants/architecture.md)
52. **Lo que todas las pantallas comparten se resuelve con UNA pieza y un detector, no pantalla a pantalla** → [arquitectura](invariants/architecture.md)
53. **Los tests de una funcionalidad nueva —o de un cambio en ella— se diseñan cubriendo todos sus caminos E2E, también los que se recorren por la pantalla; no solo el camino que se acaba de programar** → [tests](invariants/tests.md)
54. **El informe de cobertura del run es la lista de caminos sin red del código NUEVO: cada línea sin cubrir se clasifica y se cierra. Objetivo para lo nuevo: el 100 % de líneas** → [tests](invariants/tests.md)
55. **Rojos que cambian según el reparto entre procesos y pasan por separado = estado de proceso compartido entre tests. Se corta para toda la clase en el `conftest` raíz, no persiguiendo uno a uno a quien lo ensucia** → [tests](invariants/tests.md)
56. **Un fallo de historial del navegador (Atrás que no sale, una entrada sobrescrita, un paso o un clic que se pierde) se reproduce en un navegador real sin pantalla, leyendo las entradas del historial; no con un test que simula el enrutador** → [interfaz](invariants/ui.md)
57. **Un test que pasa a la primera, antes del arreglo, se revisa por sus datos: el entorno de test puede sembrar otra versión del contenido que el despliegue** → [tests](invariants/tests.md)
58. **Un escenario que el test coloca escribiendo en la base no es cobertura E2E de ese camino: se declara parcial, se busca la vía por el proveedor real y, si no la hay de forma fiable, lo cubre QA por la UI con el apoyo de Code** → [tests](invariants/tests.md)
59. **Quien dice a la pantalla «terminado» responde con el hecho que produce el efecto, no con el primer aviso del proveedor; y el test pregunta en el intervalo** → [interfaz](invariants/ui.md)
60. **En un entorno con recarga en caliente que usa otra persona, guardar es desplegar: el cambio se CARGA en otro sitio antes de que lo vea el proceso vivo** → [proceso](invariants/process.md)
61. **Los tests de integración derivan de los del sistema: una variante de una pieza común se prueba UNA vez, en la matriz del sistema, no módulo a módulo** → [tests](invariants/tests.md)
62. **Una caché que se invalida por escrituras cuenta SOLO los cambios que alteran lo que sirve, y sus dependencias se miden, no se suponen** → [arquitectura](invariants/architecture.md)
63. **Un identificador no es una descripción: toda referencia a una incidencia, un documento o un encargo lleva su id Y unas pocas palabras de qué es, con las palabras de quien lo contó** → [proceso](invariants/process.md)
64. **En un entorno desplegado —todo el que no es el de desarrollo de tu máquina: preproducción, producción, un servidor compartido— Code no cambia nada por su cuenta: lee lo mínimo y cada escritura espera el «sí» explícito del responsable a ESA acción, después de habérsela descrito** → [proceso](invariants/process.md)
65. **Todo fichero de código tiene un suelo de cobertura del 80 % de líneas en la batería completa, y el objetivo es el 90 %. Lo que queda fuera se declara con su motivo; nunca se excluye en silencio** → [tests](invariants/tests.md)
66. **Una marca de «inestable» se revisa con el historial de baterías: el mismo mensaje repetido no es ruido, es una causa determinista, casi siempre una carrera del producto** → [tests](invariants/tests.md)
67. **El test de un arreglo reproduce la petición que manda el cliente real (cuerpo entero, cabeceras, secuencia) y el estado que ese cliente conserva; no la petición mínima que confirma tu hipótesis** → [tests](invariants/tests.md)
68. **Una pregunta de decisión al responsable se entiende sola y con sus palabras; y lo que ya decidió no se le vuelve a preguntar, ni entero ni por casos** → [proceso](invariants/process.md)
69. **Al auditar un entorno desplegado, cada hallazgo se clasifica primero como diseño (de Code: se sigue hasta su causa) o configuración (del responsable: una línea con dónde se arregla, y nada más)** → [proceso](invariants/process.md)

## Cuándo invocar esta skill

Se activa por **frases gatillo del `description`** (el modelo decide al detectar el contexto) o invocándola **explícitamente** con `/testing-orchestration`. No hay auto-trigger por edición de archivos: las skills solo disponen de `name`+`description` para el disparo (ver cabecera).

Casos típicos:
- Vas a empezar una feature/fix nueva → workflow G (plan-guardian).
- **El arranque llega escueto y nombra el trabajo por su ID** — «vamos con BUG-123», «seguimos con el doc 45, PR 2», «retomamos lo de X», «let's do BUG-N» — sin decir «feature» ni «fix». Es exactamente el mismo caso que el anterior y se carga la skill **antes** de leer código o editar: si el ID apunta a un doc de análisis con plan, ese plan se audita con workflow G (sobre todo §1, los tests EXISTENTES a re-correr, que los docs suelen omitir) y luego se ejecuta con workflow D por cambio. Por qué se escribe aparte: es la forma más frecuente de arrancar trabajo y la que menos palabras gatillo trae, así que es la que se escapa (caso real: un arranque así no cargó la skill y hubo que reconducir el trabajo a mitad).
- **Vas a crear/redactar un doc de análisis que incluya el plan de implementación** ("vamos a crear un doc de análisis para abordar desde él los cambios, fixes, procedimientos y tasks") → workflow G. Por qué: ese documento ES el plan de diseño — si nace sin la estructura del plan-template (tests afectados, RBAC, i18n, gates, definition of done por PR) ni test contracts (§H) e invariantes (§G), los PRs posteriores heredan el gap y reaparece como regresión sin red. El trigger NO requiere que la sesión toque código ni ejecute tests: la skill aplica en la redacción del plan, no solo en su ejecución. (Aprendizaje 2026-07-14: se omitió cargar la skill ante "vamos a crear un doc de análisis…" por clasificarla como 'investigación pura'.)
- **Un "hotfix" / "parche rápido" / serie de hotfixes** (aunque el usuario le quite importancia) → workflow D (`baseline→red→fix→green`), invariante 22. NO saltarse el test-first por ser "rápido", y el test que confirma el rojo es **E2E**: un unitario con mocks confirma tu hipótesis del bug, no el bug. Re-activar en CADA hotfix de una cadena.
- **Un arreglo pasó su test y la validación por la UI lo ve fallar igual** → invariante 67: compara la petición del test con la que manda el cliente (cuerpo entero, cabeceras, caché) antes de tocar más código; rehaz el test con la del cliente y míralo en rojo.
- **Vas a crear o tocar una factoría de DERIVADOS de un recurso** (variantes de imagen, miniaturas, formatos alternativos, recortes) → invariante 43: tests por tramos del espacio de entrada, ciclo de vida completo, legacy fabricado (incluido el dato del que depende la derivación) y traza de migración perezosa como contrato.
- **Un hallazgo de Lighthouse / PageSpeed / Search Console / validador externo, o un cambio en el meta-html/dynamic rendering** → invariante 25: identificar con curl+UA qué documento (meta-html vs SPA) mira el observador + inventario de consumidores del endpoint.
- **Un bug de "no se actualiza / queda stale hasta refresh"** (caché frontend) → invariante 23: localizar la mutación, invalidar la clave, auditar TODAS las vistas que muestran ese estado + red→green.
- **Vas a diseñar los tests de una funcionalidad nueva o de un cambio en ella** («qué tests hacen falta», «asegúrate de que hay tests de eso», «cubre restaurar / otro país / la pantalla») → invariante 53: inventario de todos sus caminos E2E (restaurar, persistencia de lo editado, cambio de contexto con cobro y envío, pantallas de QA) antes de escribir el primero.
- **Vas a DISEÑAR un test de integración E2E contra un proveedor externo** (pasarela, mensajería, logística: cualquier cosa con webhooks), o a migrar uno viejo que se los inventa → invariante 36. Conviene cargar la skill **antes de escribir el test**, no cuando falle: el catálogo de trampas de ese invariante es una lista de cosas que parecen razonables mientras las escribes y solo se ven mal después.
- **Vas a AUDITAR o explorar código** (auditoría, diagnóstico de un bug, alcance de un fix o hotfix, feature nueva, refactor, revisar qué tests cubren algo) → invariante 27: se explora con el **grafo** (`codebase-memory-mcp`), no con `grep`. El grep sobre CÓDIGO es fallback de urgencia y obliga a declarar en el entregable que la cobertura es parcial. Por qué importa el orden: un inventario hecho por texto **parece completo y no lo está** — sus falsos negativos (alias de import, llamadas dinámicas, reexports, herencia) son justo los puntos que luego producen el defecto silencioso del invariante 37.
- **Vas a cambiar un invariante GLOBAL**: añadir un guard que aborta, sustituir un camino por otro, restringir una configuración a menos valores (`choices=(...)`), o cambiar la firma de algo que se llama desde varios sitios → invariante 37: inventario por grafo de llamadores **y** de los tests que verifican la regla vieja, todo en el mismo commit. Conviene cargar la skill **antes** del cambio: después, lo que queda con la regla anterior sigue en verde y no hay señal que lo delate. Gatillo adicional: si te descubres parcheando el **segundo** caso por separado, ya estás dentro de este invariante.
- **Vas a tocar un entorno desplegado** (preproducción, producción, un servidor compartido: mirar su estado, borrar un resto, desplegar) → invariante 64: se lee lo mínimo y cada escritura espera el «sí» explícito del responsable a esa acción.
- **Vas a auditar un entorno desplegado** (indexación, redirecciones, avisos de un buscador o validador tras un despliegue) → invariante 69: cada hallazgo, diseño o configuración desde el principio; solo lo de diseño se investiga.
- Quieres lanzar tests (`test:module / test:api / test:bg / test:stripe / test:full / test:unit`).
- Diagnosticas `relation "users" does not exist`, `QueuePool limit`, `TimeoutError`, schema corruption.
- Vas a marcar/desmarcar `xfail`, `stripe_flaky`, `bg_flaky`, `stripe_heavy`.
- Audit post-run de `logs/test_runs/<ts>_<label>/`.
- "Verificación manual desde la perspectiva del usuario".
- Cambios en i18n.
- Cambios en migraciones.
- "Status del sprint" / "resumen de runs y bugs".

## Workflows orquestados extremo-a-extremo

| ID | Nombre | Disparo típico | Comando inicial | Cierre |
|---|---|---|---|---|
| **G** | Plan-guardian | "voy a añadir feature X" / "vamos a crear un doc de análisis con el plan de implementación" | emite `plan-template.md` (inline o embebido en el doc de análisis) | plan validado por 6-checks |
| **A** | Restart dev (site) | "down y rebuild dev" | `manage.sh down → build:dev → up:dev` | `up:dev` reporta READY + smoke `/api/health` |
| **B** | Restart test stack | "reset test" | `test:clean → build:test` | imagen test fresh |
| **C** | Run + audit canónico | `test:module/api/bg/stripe/full/unit` | preflight → run con captura → audit run dir | veredicto PASS/FAIL/SKIP |
| **D** | Test → fix → re-run | post-cambio backend, bug fix, refactor | baseline → **E2E en rojo** (visto fallar, antes del fix) → fix → (cambio de pantalla: **validación visual de QA**, rol de Code punto 6) → re-run | scope verde, sin regresiones, máx 3 intentos (variable) |
| **E** | Detect tests afectados | edit en código fuente backend (path declarado en `CLAUDE.md`) | `git diff` + grep imports + símbolos | tabla con confianza alta/media/baja |
| **F** | Manual UI test | "verificación manual" | A → guion UI → audit reactiva | reporte clasificado |
| **H** | Validate migrations | edit `{{migrations_path}}*` | `validate_migrations.sh` | IDs únicos + chain coherente |
| **I** | Sprint status | "report del sprint" | agrega runs + bugs + markers | reporte consolidado |
| **J** | i18n coherence | edit `{{locales_path}}` | check N locales (dinámico) + **cobertura código→locale (paso 7, multilínea-safe)** + cross-check user manual + tests | gaps reportados |
| **K** | Self-check de adopción | `/testing-orchestration self-check` | 8 verificaciones (peer doc, orquestador, docker stack, paths, locales, bug tracker dual, markers pytest, env vars) | 0 errores `[FAIL]` |
| **L** | Release & versionado | "vamos a hacer release" / "tag de release" | `version:tag --release --patch\|--minor\|--major` | tag creado + push + `RELEASE_NOTES.md` promovido (Unreleased → bloque del tag) |
| **N** | Integrar main: factorías nuevas y bugs dirigidos a la rama | traer main a una rama / antes de mergear una rama a main / retomar una rama tras un merge ajeno | diff `merge-base..main` del peer doc, doc de arquitectura y skill + reindex del grafo + entradas del bug tracker con el campo de rama de ESTA rama | tabla factoría nueva → ¿aplica? → entrada/punto de uso/fila de matriz, y cada bug dirigido a la rama arreglado, planificado o descartado con su porqué, ANTES de seguir |
| **M** | Auto-aprendizaje (self-learning) | emerge un aprendizaje reutilizable durante cualquier tarea | formular 1 línea → clasificar destino (skill/proyecto/tracker) → **PREGUNTAR al usuario** con la propuesta redactada → escribir al confirmar (destino=skill: redactar SIEMPRE con `skill-creator:skill-creator` + commit submódulo + `manage.sh install:skill … --force`) — NOTA: `skill-creator` es una skill de **PLUGIN de `.claude`** (`claude-plugins-official`), NO una skill del proyecto: no aparece en `skills/` ni en `skills:list`, se invoca por su nombre `skill-creator:skill-creator`; no concluir "no está disponible" por buscarla solo entre las skills del proyecto | aprendizaje capturado en su destino o descartado |

**Plan G envuelve a los demás** durante el diseño de feature/fix:

```
G ──┬── 0. precondición: status repo limpio
    ├── 1. ejecuta E (detect tests afectados → subset focalizado refinado)
    ├── 2. arquitecto diseña Service
    ├── 3. unit test + RUN subset focalizado (gate temprano) — workflow D si rojo
    ├── 4. Route + RBAC (capas ad-hoc del proyecto, ver plan-template §4)
    ├── 5. Integration test
    ├── 6. Build + RUN módulo (gate completo) — workflow D si rojo, max 3
    ├── 7-9. Frontend + refactor consumidores + i18n N locales
    ├── 10. ejecuta F (manual UI test) y consolida reporte
    └── 11-12. docs (manual + bug tracker + doc políticas si aprendizaje) + definition of done
```

D, E, F, C, H, I, J también pueden invocarse standalone (sin G).

**Variantes adicionales del Plan G** (ver plan-template.md):
- **Refactor puro** — omite §4, §7-§10 (conserva §1, §2, §3, §6, §11, §12).
- **Hotfix urgente** — sólo §0, §1, §6, §11, §12 (test post-fix no negociable).
- **Config / migration only** — §0 + workflow H + §6 (regresión completa) + §11.

Detalle paso a paso de cada workflow: ver [workflows.md](workflows.md).

## Markers y políticas (resumen)

- `xfail` / `xpass`: sync con resultados reales — solo se añade tras observar fallo reproducible y diagnosticado; solo se quita tras re-ejecutar y verde en mismo contexto.
- `stripe_heavy` / `bg_heavy` / equivalentes del proyecto: aislamiento phase 2 + cooldown.
- `stripe_flaky` / `bg_flaky` / equivalentes: phase 3 retry-on-failure (3 attempts, cooldown según dominio — 30s Stripe, 15s bg).
- **No** existe `api_flaky` / `unit_flaky` — fallos ahí son bugs deterministas, no flakiness.

Detalle: [policies.md](policies.md) §flaky.

## Bug tracker dual (acción de la skill)

- **Abrir bug**: añade entrada en `{{bug_tracker_active}}` (activo, mínimo de abiertos) usando §1 de [bug-tracker-template.md](bug-tracker-template.md).
- **Un bug se nombra como lo contó quien lo reportó, y así se cita siempre** (invariante 63): el título de la entrada es el síntoma con las palabras de quien lo reportó —el responsable, la sesión que desarrolla o QA; «Detectado por» dice quién—, no el diagnóstico posterior; y toda mención del bug, dentro y fuera del tracker (otra entrada, el plan, un resumen, un encargo o informe de QA, la nota de versión, el commit que lo cierra), lleva el id y ese nombre abreviado. Detalle en la plantilla, §1 «Reglas».
- **Todo bug o gap que se ABRE lleva su test que lo DESTAPA** (petición del usuario 2026-09-08): un test en ROJO que captura el hecho sorprendente por el camino real (endpoint), marcado `pending_bug` con el ID del bug en su docstring, y la entrada del tracker referencia el test POR NOMBRE. Por qué: una entrada sin test es una descripción que envejece — nadie sabrá después si el hecho sigue ocurriendo, y al abordar el bug habrá que redescubrirlo; el test `pending_bug` mantiene el hecho VIVO (corre en `test:bugs`, no rompe la pipeline) y al arreglar el bug se desmarca y se convierte en la red del fix. Si el bug es un GAP con decisión de producto pendiente, el test afirma la expectativa más razonable del operador y su docstring declara que se SUSTITUIRÁ por el comportamiento decidido — su trabajo es sostener el hecho hasta que la decisión exista. Excepción: entradas de pura deuda de diseño sin comportamiento observable hoy (no hay hecho que destapar) — se declara en la entrada.
- **Cerrar bug**: mueve entrada del activo a `{{bug_tracker_history}}` (gemelo) en el mismo commit que aplica el fix, reescrita con §2 de la plantilla. La skill **modifica ambos archivos** vía `Edit`/`Write` allowed-tools — operación **cohesiva** en un único commit (atomicidad delegada a git, no transaccional a nivel filesystem).
- Mantiene el activo mínimo y el gemelo append-only con índice por dominio.
- Workflow I (`/testing-orchestration status`) verifica integridad: conteo, IDs duplicados, estados anómalos.

## Definition of done de un sprint que usa la skill

- Tests de la regresión scope = verde.
- Suite afectada = sin regresiones.
- **`test:unit` COMPLETO en verde tras el último commit de código** (invariante 41 — los E2E no lo sustituyen).
- **Gate por ENUMERACIÓN de familias, no de memoria** (invariante 41): el registro de cierre nombra CADA familia del arnés (unitaria, API/integración, E2E de proveedor completa, tareas de fondo, …) con su resultado; familia ausente = gate incompleto; exclusión deliberada = escrita con su razón.
- xfail/xpass markers sincronizados.
- Bug tracker activo + gemelo actualizados (entradas movidas en mismo commit).
- User manual actualizado si hay impacto user-facing.
- i18n N locales si hay strings nuevos.
- Doc de políticas del proyecto actualizado si surgió patrón/anti-patrón nuevo.

## Navegación a contenido detallado

- Step-by-step de cada workflow A-N: [workflows.md](workflows.md)
- Plantilla literal copiable del plan G + variantes (refactor / hotfix / config-only): [plan-template.md](plan-template.md)
- Plantillas copiables del bug tracker (open/close/NO-BUG/reopen): [bug-tracker-template.md](bug-tracker-template.md)
- Políticas generales (rebuild, anti-colisión, xfail, RBAC, idempotencia, lifecycle bug tracker): [policies.md](policies.md)
- External providers (Stripe / PayPal / similares — heavy, flaky, sidecar, playbooks lifecycle E2E, idempotency tests): [stripe-integration.md](stripe-integration.md). **Eliminar este archivo si el proyecto no usa external billing providers**.
- Manual user-perspective tests (rebuild dev, guion UI, audit reactiva, reporte clasificado): [manual-testing.md](manual-testing.md)
- Audit post-run (run dir, archivos exigidos, formato veredicto, política DISCREPANCIA): [audit.md](audit.md)
- Comandos referencia tabla completa con flags (`manage.sh test:*`, recovery, síntomas) y cómo se activa la skill (triggers): [commands-reference.md](commands-reference.md)
- Texto completo de las invariantes 11-69, por tema: [tests](invariants/tests.md), [arquitectura](invariants/architecture.md), [proceso](invariants/process.md), [interfaz](invariants/ui.md)
- Alrededor de cada `test:*` (workflows B/C/D/F): pre-flight con el algoritmo de frescura de la imagen, matriz de flags y auditoría post-run: [running-tests.md](running-tests.md)
- Emisión de la plantilla del plan G: [plan-template.md](plan-template.md) (sección final)
- Instalación de la skill en Claude Code y scripts del proyecto que referencia: [installation.md](installation.md)
