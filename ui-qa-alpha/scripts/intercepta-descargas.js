// Las descargas de la página no llegan al navegador (references/tecnicas-navegador.md §16): cada blob que la página
// crea queda en window.__blobs ([hora, Blob]) y cada enlace de descarga, en lugar de bajar a Descargas, se apunta en
// window.__bloqueadas ([hora, nombre del atributo download, dirección COMPLETA]). El clic lo das tú, con el ratón.
// Instalar: (0,eval)(await (await fetch('http://127.0.0.1:8765/_ayudantes/intercepta-descargas.js')).text())
(() => {
  if (window.__intercepta) return 'ya instalado';
  window.__blobs = []; window.__bloqueadas = [];
  const orig = URL.createObjectURL;
  URL.createObjectURL = function (b) { window.__blobs.push([Date.now(), b]); return orig.call(URL, b); };
  const esDescarga = a => a && a.tagName === 'A' && (a.hasAttribute('download') || /^blob:/.test(a.href || ''));
  const apunta = a => window.__bloqueadas.push([Date.now(), a.download || '', a.href || '']);
  const oc = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (esDescarga(this)) { apunta(this); return; } return oc.apply(this, arguments); };
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a');
    if (esDescarga(a)) { e.preventDefault(); e.stopImmediatePropagation(); apunta(a); }
  }, true);
  window.__intercepta = true; return 'instalado';
})()
