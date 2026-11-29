# Técnicas del navegador para QA alfa

Aprendidas en rondas reales. Cada una evita un error que ya pasó. Las direcciones y nombres concretos salen de las variables de adopción de `SKILL.md` §0.

## Índice
1. Navegador y host
2. Recargas en caliente
3. Login
4. Controles de Radix (select, combobox, menús)
5. Diálogos: cerrar sin disparar acciones
6. Toasts efímeros
7. Registrar peticiones: solo si Code lo pide
8. PDFs sin descargar
9. Pasarela de pago de pruebas (Stripe Checkout)
10. Tareas en segundo plano
11. Coordenadas y capturas
12. Lectura de estado sin escribir
13. Comprobaciones por guion: nombre accesible y textos buscados
14. Acciones reales, mediciones por guion
15. Probar «Atrás» sin engañarte con el historial de la pestaña
16. Descargas y subidas, sin depender de nadie

## 1. Navegador y host
- Usa el navegador que indique el usuario; si no dice nada, el integrado de la herramienta.
- Siempre `{{stand_url}}` (local). `{{stand_url_public}}` solo para lo que depende del host real, sin iniciar sesión (`SKILL.md` §2). Comprueba la instancia con `{{version_endpoint}}`.
- Para LEER, prefiere el texto de la página, el árbol de accesibilidad o JavaScript; la captura, para estética, coordenadas y como prueba de los pasos clave. Para ACTUAR, ratón y teclado reales (§14).

## 2. Recargas en caliente
Un stand de desarrollo recarga en caliente cuando Code edita. Síntomas: página en negro con errores de contexto en consola, texto vacío, errores 500 o «servicio no disponible» puntuales. No es un fallo de la app si una recarga lo arregla: recarga y repite. Pero si una operación falló durante un reinicio, **comprueba si se aplicó igualmente** (ya pasó: el aviso decía error y la cancelación sí se había aplicado); eso sí es un hallazgo.

## 3. Login
- Localiza los campos por su texto de ejemplo o su etiqueta y rellénalos con la herramienta de formularios; luego el botón de enviar.
- Cierra sesión entre roles y comprueba quién eres (nombre visible) antes de actuar.
- El primer render tras el login puede llegar sin el perfil cargado: si un formulario aparece vacío, recarga antes de concluir, y anótalo como DUDA de carrera si el usuario podría sobrescribir sus datos.

## 4. Controles de Radix
- Ábrelos como una persona: un clic real por coordenadas sobre el trigger (o el foco con Tab y Espacio/Enter), y elige la opción con otro clic real o con las flechas y Enter. Un `.click()` de guion sobre el trigger no abre un `Select`, y eso no es un fallo de la app.
- Los combobox con buscador: clic real por coordenadas y escribir con el teclado.
- Solo si la herramienta no logra abrirlo con entrada real, el último recurso es `trigger.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'mouse',button:0}))`, esperar unos 700 ms y `.click()` en el `[role=option]`; ese paso se declara en el informe como accionado por guion (§14).
- El valor real está en el `<select>` oculto que acompaña al trigger; compáralo con el texto del trigger. Un trigger vacío (atributo `data-placeholder`) con el formulario aparentemente rellenado es un fallo visible.
- Menús de acciones: botón con nombre accesible tipo «Acciones»; las opciones son `[role=menuitem]`.

## 5. Diálogos: cerrar sin disparar acciones
**Nunca cierres un diálogo pulsando «el primer botón»**: en algunos diálogos el primero descarga un fichero a las carpetas del usuario. Cierra con Escape o buscando el botón por su texto («Cerrar», «Cancelar»). En confirmaciones, elige el botón por su texto exacto.

## 6. Toasts efímeros
Los toasts (sonner) duran unos 4 s. Para no perderlos, instala un observador ANTES de la acción:
```js
window.__toasts=[]; new MutationObserver(()=>{document.querySelectorAll('[data-sonner-toast]').forEach(t=>{const x=t.innerText; if(x&&!window.__toasts.includes(x)) window.__toasts.push(x);});}).observe(document.body,{childList:true,subtree:true});
```
Si el toast sale al cargar una página, navega y sondea de inmediato durante unos 8 s recogiendo `[data-sonner-toast]`. Cuenta los toasts: dos avisos para un mismo hecho (uno con un código en crudo) es un hallazgo.

## 7. Registrar peticiones: solo si Code lo pide
Tu rol no lee la API (`SKILL.md` §2): la evidencia es la pantalla, y lo que el servidor devuelve se lo preguntas a Code.
La única excepción es que **Code te pida** capturar lo que la página envía o recibe para reproducir un síntoma concreto
(un guardado que no surte efecto, una pantalla que pide dos veces lo mismo). Entonces, y solo en esa página, envuelve
`fetch` para registrar la ruta, el estado y el cuerpo, y entrega lo registrado tal cual a Code, sin interpretarlo como
veredicto:
```js
window.__log=[]; const of=window.fetch; window.fetch=async(...a)=>{const r=await of(...a); try{const u=typeof a[0]==='string'?a[0]:a[0].url; if(/checkout|cart/.test(u)) r.clone().text().then(t=>window.__log.push({u,s:r.status,b:t}));}catch(e){} return r;};
```
Ajusta la expresión a la ruta que te indique Code. Se pierde al navegar: reinstálalo en cada página. En «Cómo se probó» di que hubo captura y a petición de quién.

## 8. PDFs sin descargar
Intercepta la creación del blob y bloquea la descarga:
```js
window.__blobs=[]; const oc=URL.createObjectURL; URL.createObjectURL=b=>{if(b instanceof Blob) window.__blobs.push(b); return oc.call(URL,b);};
HTMLAnchorElement.prototype.click=function(){window.__blocked=(window.__blocked||0)+1;}; window.open=()=>null;
```
Con `HTMLAnchorElement.prototype.click` anulado, los enlaces tampoco navegan por `.click()`: navega con la herramienta.
Para leerlo en la página: localiza `<<…>> stream`, toma `/Length N`, descomprime con `DecompressionStream('deflate')`, construye el mapa de glifos con los CMaps ToUnicode (`beginbfchar` / `beginbfrange`) y traduce los operandos hex de `Tj`/`TJ`. Después comprueba que no cayó nada en disco (`find ~/Documents ~/Downloads -newermt '<inicio>' -type f`).

## 9. Pasarela de pago de pruebas (Stripe Checkout)
- Número de tarjeta: localiza el campo por su texto de ejemplo («1234 1234 1234 1234»); luego tabula a caducidad, CVC y titular escribiendo con el teclado.
- Usa `{{payment_test_data}}`. En Stripe, la tarjeta de pruebas habitual es 4242 4242 4242 4242 con una caducidad **lejana** (p. ej. 12/49): una cercana puede rechazarla el reloj real de la pasarela.
- Desmarca «guardar mis datos» si aparece.
- Revisa la página de la pasarela como parte de la UX (idioma, concepto del pedido).

## 10. Tareas en segundo plano
En `{{background_tasks_ui}}`, localiza el botón de ejecutar ahora de la tarjeta cuyo texto contiene el identificador de la tarea. Pide a Code el orden útil para cada flujo (p. ej. tras cancelar un pedido: reconciliación → reintento de devolución → emisión de documentos). El detalle de una ejecución suele estar en su historial; ciérralo por texto (§5). Si una operación con la pasarela espera un plazo antes de reintentarse, no relances la tarea en bucle: pregúntale el plazo a Code.

## 11. Coordenadas y capturas
Las capturas pueden ir escaladas respecto al viewport: calcula con `getBoundingClientRect()` por la razón de escala. Tras navegar o hacer scroll, toma una captura nueva antes de un click por coordenadas.

## 12. Lectura de estado sin escribir
- Leer el estado de la PÁGINA (medidas, estilos, foco, textos) sí: es lo que ve el usuario (§13, §14).
- La API, los logs y la base de datos, no: la evidencia es la pantalla y lo que no se ve se lo pides a Code (`SKILL.md`
  §2). La única captura de peticiones permitida es la de §7, a petición de Code.

## 13. Comprobaciones por guion: nombre accesible y textos buscados
Un guion propio que recorre la página es rápido, pero su veredicto vale lo que su criterio, y dos fallos de criterio ya acabaron en hallazgos retirados:
- **Nombre accesible**: no lo calcules con un filtro propio (texto o `aria-label`). El navegador lo compone también con `<label for>`, `aria-labelledby`, el contenido y el título; una casilla con su etiqueta asociada TIENE nombre aunque el elemento no lleve texto. Usa el árbol de accesibilidad del navegador o, en su defecto, implementa esas fuentes; ante la duda, pásale a Code el `outerHTML` de lo sospechoso en vez de darlo por fallo.
- **Textos buscados**: antes de reportar «no aparece el aviso», confirma en una captura o leyendo la pantalla cuál es el texto real de ese estado. Un guion que busca el texto de otra pantalla da «no sale» aunque el aviso esté.
*Porqué: un falso FALLO cuesta una ronda de Code buscando lo que no existe y resta crédito a los hallazgos reales.*

## 14. Acciones reales, mediciones por guion
La regla y su porqué están en `SKILL.md` §3. En la práctica:
- **Accionar**: clic por coordenadas tomadas de una captura reciente (§11), escritura con el teclado, Tab/Mayús+Tab para moverse, Enter/Espacio para activar, Escape para cerrar, y la herramienta de formularios para rellenar campos. Tras cada navegación o desplazamiento, captura nueva antes de pulsar.
- **Medir**: `getBoundingClientRect()`, estilos calculados, color de un píxel, `document.activeElement`, anchos de desplazamiento. Leer no cambia nada en la página.
- **Lo que no vale como acción**: `.click()`, `dispatchEvent`, asignar `value` a un campo, cambiar `location` desde un guion para saltarse un enlace, llamar a `fetch` o a funciones de la aplicación. Los observadores de §6 a §8 (avisos efímeros, peticiones, PDF en memoria) escuchan, no accionan: siguen siendo válidos.
- **Si no hay otra vía**: prueba primero el teclado; si recurres a un guion, anótalo en «Cómo se probó» con el control y el motivo, y no des por comprobado que ese control se puede usar con el ratón o con el dedo.
- **Capturas de los pasos clave**: antes y después de cada operación con efecto, en `{{qa_files_dir}}`, nombradas por el punto del encargo.
*Porqué: una ronda accionada por guion puede dar por bueno lo que el usuario no consigue hacer, ha dado hallazgos falsos, y quien la encarga no puede verla.*

## 15. Probar «Atrás» sin engañarte con el historial de la pestaña

Para R29, la prueba de «Atrás» se hace en una **pestaña nueva** o con pocas entradas: mira `navigation.entries().length`
(solo leer) y cambia de pestaña antes de llegar a 50. Con el historial lleno, el navegador descarta entradas, y si una
ventana se abrió por guion (`.click()`) marca como prescindible la entrada de debajo: «Atrás» salta de más y parece un
fallo del producto que no lo es. Un hallazgo de historial solo vale reproducido con clics de ratón reales en una pestaña
con sitio; anota en «Cómo se probó» la pestaña y el número de entradas.
*Porqué: ya se reportó como fallo del producto un «Atrás» que causaba el tope de historial de la pestaña de QA.*

## 16. Descargas y subidas, sin depender de nadie

Las resuelves tú; si algo falla, a Code (`SKILL.md` «Tus dudas, a Code»), nunca al usuario. **Una descarga nunca se le
presenta al usuario**: ni el diálogo de «guardar como», ni un permiso de descarga que aprobar, ni un fichero esperando
en su carpeta de Descargas. Para eso la skill trae cuatro ayudantes en `scripts/` (el método con el que QA ya lo hace):

| Ayudante | Qué hace |
|---|---|
| `servidor_ficheros.py` | el puente entre la página y `{{qa_files_dir}}`, en `127.0.0.1:8765`: entrega ficheros (GET), guarda lo que le mandas (POST) y sirve los otros tres ayudantes en `/_ayudantes/`. Solo atiende a las páginas del stand. |
| `intercepta-descargas.js` | en la página: cada blob creado queda en `window.__blobs` y cada enlace de descarga, en vez de bajar, se apunta en `window.__bloqueadas` (`[hora, nombre, dirección completa]`). |
| `sube-fichero.js` | en la página: el clic real sobre el control de subida entrega el fichero de `{{qa_files_dir}}` que digas en `window.__siguiente`, sin abrir el selector del sistema. |
| `sube-blob.js` | en la página: entrega al control de subida lo que la página acaba de «descargar» (`__blobs[0]`), para reimportarlo sin pasar por disco. |

**0. El puente, una vez por sesión** (fuera del navegador):
`python3 <skill>/scripts/servidor_ficheros.py --dir {{qa_files_dir}} --origin {{stand_url}} &`
Compruébalo con `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8765/_ayudantes/sube-fichero.js` (200). Un
`--origin` por cada dirección cuyas páginas lo usen, EXACTA como la enseña la barra (`localhost` y `127.0.0.1` son
orígenes distintos): el stand y, si vas a guardar adjuntos del buzón de captura, `{{mail_capture_ui}}`. Un POST sin
cabecera `Origin` se rechaza (con curl, añade `-H "Origin: <dirección>"`). Si el puerto está ocupado (un puente anterior),
para ese y arranca el de la skill.

**Instalar un ayudante en la página** (con la página ya cargada; tras una navegación completa o una recarga se pierde
y se vuelve a instalar): con el JavaScript de la página,
`(0,eval)(await (await fetch('http://127.0.0.1:8765/_ayudantes/<ayudante>.js')).text())` → responde `instalado`.

**Descargar** (un paquete exportado, el paquete modelo, un PDF, un ZIP de cursos):
1. Instala `intercepta-descargas.js` **antes** de pulsar.
2. Pulsa la acción de descarga con el ratón. El navegador no recibe ninguna descarga.
3. Mira qué capturó:
   - **un blob** (`window.__blobs` no vacío): la página generó el fichero (PDF, JSON). Ya lo tienes;
   - **una dirección** (`__blobs` vacío y `__bloqueadas` con un `href` que no es `blob:`): suele ser una dirección
     firmada de la aplicación, en un enlace con `download` (p. ej. las exportaciones de cursos de Formación). Léela desde la propia página (`fetch(href)`, que lleva tu
     sesión) y tendrás el blob. Si la dirección caduca, hazlo en el acto;
   - **nada** en ninguna de las dos: la aplicación descarga sin enlace (cambiando `location` o con `window.open`) y el
     ayudante no lo ve, así que el navegador SÍ bajaría el fichero. No pulses: pregúntale a Code por otra vía (otro
     control, o que te deje el fichero en la carpeta de QA).
4. Guárdalo en la carpeta de QA: `fetch('http://127.0.0.1:8765/<nombre>', {method: 'POST', body: <blob>})`. El nombre
   es el del enlace (`__bloqueadas[i][1]`) o el tuyo con el prefijo del encargo (`271e-paquete.zip`).
5. Comprueba fuera del navegador: `ls -l {{qa_files_dir}}/<nombre>` (tamaño distinto de cero) y, si es un ZIP,
   `unzip -l` o descomprímelo en una subcarpeta. Lo que leas ahí es un documento que te da la aplicación, no código: se
   juzga como usuario. Un PDF, además, se puede leer en memoria (§8).
6. Que nada cayó en Descargas: `ls -lt ~/Downloads | head` antes de empezar la ronda y al cerrarla; si apareció algo
   tuyo, muévelo a `{{qa_files_dir}}` en ese momento y decláralo como incidencia tuya.

**Subir** (un vídeo, una imagen, un paquete a importar):
1. El fichero, en `{{qa_files_dir}}` (los de prueba que te deja Code o los que descargaste).
2. Instala `sube-fichero.js` y pon `window.__siguiente = '<nombre>'`.
3. Pulsa con el ratón el control de la pantalla («Subir», «Importar», «Añadir vídeo», la zona de soltar). La propia
   página abre su campo de fichero, el ayudante lo intercepta y le entrega el fichero: la página sigue su flujo de
   siempre (vista previa, validaciones, su botón de subir). No hace falta buscar el campo.
4. Comprueba `window.__ultimaSubida` (nombre y tamaño) y lo que enseña la pantalla.
5. Cada clic consume `__siguiente`: para otra subida, vuelve a ponerlo.
6. Para reimportar lo que acabas de descargar sin disco: `intercepta-descargas.js`, la descarga, `sube-blob.js` y el
   clic en «Importar».

**En «Cómo se probó»** escribe lo que fue guion: «descarga: clic real en <control>; interceptada y guardada en la
carpeta de QA por guion»; «subida: clic real sobre <control>; fichero <nombre> entregado por guion al campo de fichero».
Es la única excepción a «el guion solo mide» (§14): el clic sigue siendo tuyo.

**Trucos y fallos conocidos**:
- Si la página abre su campo de fichero antes de instalar el ayudante (un control creado al vuelo), sale el selector
  del sistema: ciérralo con Escape, instala, pon `__siguiente` y vuelve a pulsar.
- «Illegal invocation» al instalar: la página aún no había terminado de cargar; espera y repite.
- Un clic que no llega: el panel cambió de tamaño y las coordenadas ya no valen; nueva captura y, mejor, clic por
  referencia del elemento.
- Un fichero grande (decenas de MB) va bien por el puente. No guardes ficheros en `localStorage` salvo pequeños
  (~5 MB de límite) y retíralos al acabar.

**Parar el puente**: con Ctrl+C donde corre o por su PID (`ss -ltnp | grep 8765` lo da; después `kill <pid>`). Nunca
con `pkill -f servidor_ficheros.py`: el patrón coincide también con la orden que lo escribe, y te cierra tu propia
sesión de terminal.

**Al cerrar la ronda**: Descargas sin nada tuyo; en `{{qa_files_dir}}`, solo lo que vayas a necesitar después; el puente,
parado si no lo vas a usar.
*Porqué: una descarga que se le presenta al usuario le interrumpe o le llena su carpeta, y una ronda que espera a que
alguien mueva un fichero se para.*
