// Subida sin el selector del sistema (references/tecnicas-navegador.md §16): el clic REAL sobre «Subir», «Importar» o
// la zona de soltar llega al control de ficheros; en lugar de abrir el selector nativo, se le entrega el fichero de la
// carpeta de QA que digas en window.__siguiente. Cada clic lo consume: ponlo otra vez para la siguiente subida.
// Instalar: (0,eval)(await (await fetch('http://127.0.0.1:8765/_ayudantes/sube-fichero.js')).text())
// Uso: window.__siguiente = '<nombre en la carpeta de QA>'; pulsa el control con el ratón; mira window.__ultimaSubida.
(() => {
  if (window.__subeFichero) return 'ya instalado';
  const base = window.__puente || 'http://127.0.0.1:8765/';
  const tipo = n => ({ zip: 'application/zip', json: 'application/json', png: 'image/png', jpg: 'image/jpeg',
    jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm',
    vtt: 'text/vtt', csv: 'text/csv' })[(n.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  const entregar = async (input) => {
    const n = window.__siguiente; if (!n) return false;
    window.__siguiente = null;
    const b = await (await fetch(base + encodeURIComponent(n) + '?' + Date.now())).blob();
    const dt = new DataTransfer(); dt.items.add(new File([b], n, { type: tipo(n) }));
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    window.__ultimaSubida = n + ' ' + b.size; return true;
  };
  const oc = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () { if (this.type === 'file' && window.__siguiente) { entregar(this); return; } return oc.apply(this, arguments); };
  if (HTMLInputElement.prototype.showPicker) {
    const sp = HTMLInputElement.prototype.showPicker;
    HTMLInputElement.prototype.showPicker = function () { if (this.type === 'file' && window.__siguiente) { entregar(this); return; } return sp.apply(this, arguments); };
  }
  document.addEventListener('click', e => {
    const i = e.target && e.target.closest && e.target.closest('input[type=file]');
    if (i && window.__siguiente) { e.preventDefault(); entregar(i); }
  }, true);
  window.__subeFichero = true; return 'instalado';
})()
