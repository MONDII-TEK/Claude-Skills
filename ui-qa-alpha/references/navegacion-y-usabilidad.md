# Navegación, orientación y usabilidad: R26–R34

Continúa `auditoria-responsive-clics.md` (R1–R25) con lo que allí no estaba: cómo se mueve y se orienta una persona por
el sitio, qué hace cada enlace, cómo se vuelve atrás, qué ve mientras espera o cuando algo falla, y lo esencial de una
tienda. Como allí: **se miden, no se opinan**; un incumplimiento es un hallazgo con su medida y bloquea el cierre hasta
revalidarlo corregido. Se aplican en TODA pantalla que pisas, pida lo que pida el encargo.

Cada regla dice su fuente entre corchetes (lista al final). **★** = requisito normativo (WCAG 2.2, nivel A o AA); sin ★,
buena práctica de una fuente reconocida (Nielsen Norman Group, GOV.UK Design System, W3C WAI, Baymard Institute). Un ★
incumplido es FALLO; una buena práctica incumplida también, salvo que una decisión del proyecto diga otra cosa.

**Si una regla choca con una decisión del proyecto** (`{{ui_decisions}}`, el manual de usuario): manda la decisión. No
lo marques como FALLO; anótalo como **«Conflicto con una decisión»**, citando la regla, su fuente y la decisión, para que
Code lo lleve al usuario. *Porqué: las fuentes describen lo que suele funcionar; el proyecto puede haber decidido otra
cosa por un motivo que tú no ves, y quien lo reabre es su responsable, no QA.*

## Índice

- R26. Dónde estoy y cómo llego a cada sitio
- R27. Migas de pan
- R28. Enlaces que dicen adónde llevan
- R29. «Atrás» y «Volver» devuelven a donde estabas
- R30. El usuario manda: cancelar, cerrar, deshacer, no perder lo escrito
- R31. Qué está pasando: respuesta, espera y pantallas vacías
- R32. Páginas de error y de acceso denegado
- R33. Tienda: precio claro y compra sin sorpresas
- R34. Accesibilidad que no cabe en otra regla
- Fuentes

---

**R26. Dónde estoy y cómo llego a cada sitio.**
- ★ La **pestaña del navegador** dice qué es la página, con el patrón «Qué es — Sitio» (en una ficha, su nombre; con un
  formulario enviado con errores, empieza por «Error:»). Dos páginas distintas con el mismo título, o un título genérico
  en una ficha, es FALLO. [WCAG 2.4.2] [GOV.UK Writing for UIs] [GOV.UK Error summary]
- ★ El **menú principal, el pie y el buscador** están en el mismo sitio y en el mismo orden en todas las páginas; una
  función que se repite (buscar, carrito, cuenta, ayuda, contacto) lleva el mismo nombre e icono en todas. Compáralo
  recorriendo al menos tres páginas. [WCAG 3.2.3, 3.2.4, 3.2.6]
- La entrada del menú de la sección en la que estás se ve **marcada** (no solo por color, R7), en escritorio y en el
  menú del móvil. Sin marca, la persona no sabe en qué parte está. [NN/g 10 heurísticas, n.º 1 y 6]
- ★ Nada más cargar, pulsa **Tab**: aparece un «Saltar al contenido» (o equivalente) que lleva al contenido principal.
  [WCAG 2.4.1]
- ★ A cada página se llega por **dos caminos** al menos (menú, buscador, enlaces, mapa del sitio); los pasos de un
  proceso, como el pago, quedan fuera. [WCAG 2.4.5]
- ★ Los **encabezados y rótulos** dicen de qué trata lo que encabezan («Datos de facturación», no «Sección 2»). [WCAG 2.4.6]
- *Porqué: quien no sabe dónde está ni cómo volver a lo que vio, se pierde; y el título de la pestaña es lo único que ve
  con varias abiertas, en el historial y en un lector de pantalla.*

**R27. Migas de pan.**
- Muestran la **jerarquía** del sitio (Inicio › Sección › Subsección), nunca el historial de lo visitado; cada eslabón
  menos el último enlaza a una página real. [NN/g Breadcrumbs] [W3C APG Breadcrumb]
- La página actual va al final, no es un enlace y se distingue de los eslabones; sea cual sea el criterio, el **mismo en
  todo el sitio**. [NN/g Breadcrumbs] [W3C APG Breadcrumb] [GOV.UK Breadcrumbs]
- Van arriba, antes del contenido, bajo la navegación general. En móvil no se parten en varias líneas ni se encogen: se
  acortan (el último nivel o los dos últimos). [GOV.UK Breadcrumbs] [NN/g Breadcrumbs]
- Donde la estructura tiene dos niveles o menos, o en los pasos de un proceso (para eso está el indicador de pasos), no
  hay migas. Y en una página con migas no hay además un enlace «Volver». [NN/g Breadcrumbs] [GOV.UK Back link]
- Cómo se comprueba: en cada página con migas, pulsa cada eslabón y confirma que lleva al nivel que nombra; compara dos
  páginas del mismo nivel.
- *Porqué: las migas dicen dónde estás y te suben de nivel con un clic; si mezclan historial y jerarquía, o cambian de
  forma entre páginas, confunden más de lo que ayudan.*

**R28. Enlaces que dicen adónde llevan.**
- ★ El texto del enlace (o su frase inmediata) dice adónde lleva: «Ver la factura F-2026-0012», no «Pincha aquí» ni un
  «Leer más» suelto. Dos enlaces con el mismo texto llevan al mismo sitio. Lo importante va en las primeras palabras.
  [WCAG 2.4.4] [NN/g Writing hyperlinks] [GOV.UK Writing for UIs]
- Un enlace a un **fichero** (PDF, ZIP) dice qué es y, si importa, cuánto pesa. [NN/g Writing hyperlinks]
- ★ Un enlace se distingue del texto que lo rodea por algo más que el color (subrayado, icono, peso), salvo donde el
  contexto ya dice que es un enlace (menú, cabecera). [WCAG 1.4.1] [GOV.UK Links]
- Un enlace abre en la **misma pestaña**. Si abre otra, lo dice antes de pulsarlo («(se abre en una pestaña nueva)» o un
  icono con ese texto accesible). Nada abre pestaña nueva dentro de un proceso de varios pasos. [NN/g New windows]
  [GOV.UK Links]
- Lo que parece un enlace lo es, y lo que lo es lo parece: un texto subrayado que no lleva a nada, o una fila que solo
  se puede pulsar en un icono minúsculo, es FALLO (relación con R24).
- *Porqué: la persona decide si pulsa por lo que lee; un enlace ambiguo o una pestaña que se abre sola rompe «Atrás» y
  le hace perder el hilo.*

**R29. «Atrás» y «Volver» devuelven a donde estabas.**
- La flecha **Atrás del navegador** (y el gesto de volver del móvil) vuelve a la vista anterior: no saca de la
  aplicación, no salta varios pasos, no deja la pantalla en blanco. Con un diálogo o capa a pantalla completa abiertos,
  Atrás la cierra y deja la página de debajo. [NN/g User control and freedom] [NN/g Accidental overlay dismissal]
  [Baymard Back button]
- Al volver de una ficha a su **lista**, la lista conserva su búsqueda, sus filtros, su orden, su página y la posición de
  desplazamiento; lo que se ve en los controles coincide con lo que muestra la lista. [Baymard Back button]
- En un proceso de pasos dentro de una misma página (un pago en acordeón), Atrás lleva al paso anterior, no fuera del
  proceso, y no borra lo escrito. [Baymard Back button]
- Un enlace **«Volver»** propio de la aplicación lleva a la página anterior del recorrido en el estado en que la dejaste;
  si puede haber varios orígenes, dice adónde («Volver a Pedidos»); va arriba, antes del contenido. [GOV.UK Back link]
- Cómo se comprueba: en cada flujo del encargo, entra en una ficha desde una lista filtrada y desplazada, y vuelve con
  Atrás y con «Volver»; abre un diálogo y pulsa Atrás. En una pestaña con sitio en su historial y con clics reales (`tecnicas-navegador.md`
  §15).
- *Porqué: «Atrás» es el control más usado de la web; si no devuelve a donde estabas, cada consulta cuesta rehacer la
  búsqueda.*

**R30. El usuario manda: cancelar, cerrar, deshacer, no perder lo escrito.**
- Todo diálogo tiene un **cierre visible** (X o «Cerrar», con contraste R7) en el sitio esperado; no se apilan capas sobre
  capas. Pulsar fuera de una capa con datos escritos no los pierde sin preguntar. [NN/g Accidental overlay dismissal]
- Antes de **descartar trabajo** —salir de un formulario con cambios, cerrar un borrador, cambiar de pestaña con algo sin
  guardar— se pregunta. Un formulario largo deja ver que hay cambios sin guardar. [NN/g User control and freedom]
- Toda tarea de varios pasos se puede **cancelar** en cualquier punto, y el borrado o un cambio importante se confirma
  antes o se puede **deshacer** después. [NN/g 10 heurísticas, n.º 3]
- ★ Antes de confirmar un **pago**, un compromiso o un dato con efecto legal, la persona puede revisar y corregir lo que
  va a enviar (o deshacerlo después). [WCAG 3.3.4]
- ★ Cambiar un desplegable, marcar una casilla o poner el foco en un campo **no** envía nada ni cambia de página sin
  avisar. [WCAG 3.2.1, 3.2.2]
- *Porqué: quien teme equivocarse no explora; poder salir, cancelar y deshacer es lo que da confianza para usar el
  sistema.*

**R31. Qué está pasando: respuesta, espera y pantallas vacías.**
- Cada pulsación tiene **respuesta visible inmediata** (el botón cambia, se desactiva mientras trabaja); si no, la
  persona vuelve a pulsar y la acción se repite. [NN/g Progress indicators] [NN/g 10 heurísticas, n.º 1]
- La espera se indica según dure: menos de 1 s, sin indicador; de 2 a 10 s, una animación de espera; 10 s o más, una
  barra con avance en texto («Importando 3 de 50») y, si es larga, cuánto falta y la opción de cancelar. Nada de un
  «Cargando…» fijo. Cronometra con el reloj del sistema. [NN/g Progress indicators]
- Nunca aparece «No hay elementos» mientras todavía carga para después llenarse: eso enseña algo falso. [NN/g Empty states]
- Una **pantalla o lista vacía** dice que no hay nada y POR QUÉ (todavía no hay / el filtro no deja ver nada, con el
  filtro nombrado), para qué sirve esa zona y el camino para llenarla («Crear…», «Quitar filtros»). Una frase suelta que
  informa y abandona es FALLO. [NN/g Empty states]
- ★ Los avisos de estado («Guardado», «3 resultados», «Añadido al carrito») los oye también quien usa lector de pantalla,
  sin mover el foco. No se ve a simple vista: si dudas, pídeselo a Code. [WCAG 4.1.3]
- *Porqué: la espera sin señal parece una avería, y una pantalla vacía sin explicación parece que se ha perdido algo.*

**R32. Páginas de error y de acceso denegado.**
- **Página no encontrada** (una dirección que no existe, un contenido retirado o de un módulo apagado): título y
  encabezado «Página no encontrada», sin «404» ni jerga, sin humor, sin rojo y sin culpar a la persona; ofrece el camino
  de vuelta (inicio, buscador, la sección) y, si ayuda, cómo contactar. Su pestaña no lleva el nombre de la sección
  desaparecida (R26). [GOV.UK Page not found]
- **Error del servicio**: dice que hay un problema y que lo intente más tarde, qué ha pasado con lo que estaba haciendo
  (¿se guardó?, ¿se cobró?) y una alternativa o contacto; sin códigos internos ni rojo. [GOV.UK Problem with the service]
- Un **rechazo por permiso, plazo o requisito** no se pinta como error de un campo: la pantalla explica qué impide
  hacerlo y cuál es el siguiente paso («Esta acción la hace la gestión del catálogo», «Se abre el día…»). [GOV.UK Error
  message]
- ★ Un error de formulario dice en texto qué campo y por qué, y sugiere la corrección cuando se conoce; al enviar con
  errores se conserva lo escrito, el error aparece junto al campo y, en un formulario largo, también en un resumen arriba
  con enlace a cada campo. Prohibidos «Ha ocurrido un error», «inválido» o «campo obligatorio» a secas (amplía R11 y
  R17). [WCAG 3.3.1, 3.3.3] [GOV.UK Error message] [GOV.UK Error summary]
- Cómo se comprueba: escribe a mano una dirección inventada en la web y en el panel; entra con un perfil sin permiso a
  una dirección del panel que no le toca.
- *Porqué: el error es el momento en que más fácil es perder a alguien; si le dice qué ha pasado y qué hacer, sigue.*

**R33. Tienda: precio claro y compra sin sorpresas.** (Solo donde hay venta: tienda, planes, bonos, cursos de pago.)
- El **coste total** —envío, impuestos, recargos— se ve ya en el carrito o con una estimación explicada; no aparece un
  importe nuevo en el último paso. Los costes inesperados son la primera causa de abandono de una compra. [Baymard Cart
  abandonment]
- La lista de productos dice **cuántos hay** y se ordena por precio y novedad; al volver de una ficha conserva la
  posición (R29). El botón de añadir es uno solo y no compite con otros del mismo peso. [Baymard Ecommerce best
  practices]
- La **cantidad** del carrito se cambia con botones (o botones más campo); el carrito y la cuenta están siempre a la vista
  arriba. [Baymard Checkout UX] [Baymard Ecommerce best practices]
- En el pago, los pasos hechos se resumen y se pueden revisar y corregir antes de pagar (R30); se ve la fecha o el plazo
  de entrega concreto, y la política de devoluciones se lee sin buscarla. [Baymard Checkout UX]
- Se pide **crear cuenta** lo más tarde posible; si un dato (teléfono, documento) es obligatorio, se dice por qué. Si el
  proyecto exige cuenta para pagar, es una decisión suya: no es FALLO (ver «Conflicto con una decisión»). [Baymard Cart
  abandonment] [Baymard Checkout UX]
- *Porqué: una compra se abandona por una sorpresa al final o por un paso que no se entiende; cada una cuesta una venta.*

**R34. Accesibilidad que no cabe en otra regla.**
- ★ La app funciona con el móvil en **vertical y en horizontal**. [WCAG 1.3.4]
- ★ Nada **parpadea** más de tres veces por segundo. [WCAG 2.3.1]
- Con «**reducir movimiento**» activado en el sistema, las animaciones no esenciales que provoca una interacción se paran
  (AAA: buena práctica fuerte). [WCAG 2.3.3]
- ★ El **idioma** de la página coincide con el elegido (lo detecta la traducción automática del navegador o un lector de
  pantalla) y un fragmento en otro idioma se marca. [WCAG 3.1.1, 3.1.2]
- ★ Un **tiempo límite** (cierre de sesión, una reserva que caduca) se puede ampliar o avisa al menos 20 s antes, salvo
  las excepciones del criterio. Si el proyecto ha decidido cerrar sin aviso, es «Conflicto con una decisión». [WCAG 2.2.1]
- ★ Lo que se hace con varios dedos o trazando un camino se puede hacer con un toque; la acción salta al soltar, no al
  apoyar el dedo; el nombre accesible de un botón contiene su texto visible. [WCAG 2.5.1, 2.5.2, 2.5.3]
- ★ El **autocompletado** del navegador propone nombre, correo, teléfono y dirección en sus campos. [WCAG 1.3.5]
- *Porqué: son barreras pequeñas que dejan fuera a alguien entero —quien no puede girar el móvil, quien se marea con el
  movimiento, quien escribe despacio—.*

---

## Fuentes

Consultadas el 2026-11-29.

- [WCAG …] W3C, *Web Content Accessibility Guidelines 2.2*: https://www.w3.org/TR/WCAG22/ — y sus «Understanding» por
  criterio, p. ej. https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
- [W3C APG Breadcrumb] W3C WAI-ARIA Authoring Practices, patrón Breadcrumb: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/
- [NN/g 10 heurísticas] https://www.nngroup.com/articles/ten-usability-heuristics/
- [NN/g Breadcrumbs] https://www.nngroup.com/articles/breadcrumbs/
- [NN/g User control and freedom] https://www.nngroup.com/articles/user-control-and-freedom/
- [NN/g Accidental overlay dismissal] https://www.nngroup.com/articles/accidental-overlay-dismissal/
- [NN/g Writing hyperlinks] https://www.nngroup.com/articles/writing-links/
- [NN/g New windows] https://www.nngroup.com/articles/new-browser-windows-and-tabs/
- [NN/g Legibility] https://www.nngroup.com/articles/legibility-readability-comprehension/
- [NN/g Progress indicators] https://www.nngroup.com/articles/progress-indicators/
- [NN/g Empty states] https://www.nngroup.com/articles/empty-state-interface-design/
- [NN/g Data tables] https://www.nngroup.com/articles/data-tables/
- [NN/g Applying filters] https://www.nngroup.com/articles/applying-filters/
- [GOV.UK Back link] https://design-system.service.gov.uk/components/back-link/
- [GOV.UK Breadcrumbs] https://design-system.service.gov.uk/components/breadcrumbs/
- [GOV.UK Links] https://design-system.service.gov.uk/styles/links/
- [GOV.UK Type scale] https://design-system.service.gov.uk/styles/type-scale/
- [GOV.UK Error message] https://design-system.service.gov.uk/components/error-message/
- [GOV.UK Error summary] https://design-system.service.gov.uk/components/error-summary/
- [GOV.UK Page not found] https://design-system.service.gov.uk/patterns/page-not-found-pages/
- [GOV.UK Problem with the service] https://design-system.service.gov.uk/patterns/problem-with-the-service-pages/
- [GOV.UK Writing for UIs] https://www.gov.uk/service-manual/design/writing-for-user-interfaces
- [Baymard Back button] https://baymard.com/blog/back-button-expectations
- [Baymard Applied filters] https://baymard.com/blog/how-to-design-applied-filters
- [Baymard Checkout UX] https://baymard.com/blog/current-state-of-checkout-ux
- [Baymard Ecommerce best practices] https://baymard.com/learn/ecommerce-best-practices
- [Baymard Cart abandonment] https://baymard.com/learn/reduce-cart-abandonment

Sobre cifras de tipografía: WCAG y NN/g no fijan un tamaño mínimo de letra en px. La escala de GOV.UK usa 19 px de
cuerpo y 16 px como su tamaño menor; R14 (16 px de lectura, 12 px de suelo absoluto) es el criterio de esta skill.
