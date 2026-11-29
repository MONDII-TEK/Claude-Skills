// Reimportar lo que la página acaba de «descargar» sin pasar por disco (references/tecnicas-navegador.md §16): entrega
// al control de ficheros el PRIMER blob capturado por intercepta-descargas.js, con el nombre de su enlace de descarga.
// Instalar tras intercepta-descargas.js y la descarga: (0,eval)(await (await fetch('http://127.0.0.1:8765/_ayudantes/sube-blob.js')).text())
// y pulsar con el ratón «Importar». Vale una vez (window.__entregaBlob); para otra, vuelve a ponerlo a true.
(() => {
  if (window.__subeBlob) return 'ya instalado';
  const entregar = (input) => {
    const reg = window.__blobs && window.__blobs[0]; if (!reg) return false;
    const b = reg[1];
    const n = (window.__bloqueadas && window.__bloqueadas[0] && window.__bloqueadas[0][1]) || 'paquete.zip';
    const dt = new DataTransfer(); dt.items.add(new File([b], n, { type: b.type || 'application/zip' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    window.__ultimaSubida = n + ' ' + b.size; return true;
  };
  const oc = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () { if (this.type === 'file' && window.__entregaBlob) { window.__entregaBlob = false; entregar(this); return; } return oc.apply(this, arguments); };
  window.__subeBlob = true; window.__entregaBlob = true; return 'instalado';
})()
