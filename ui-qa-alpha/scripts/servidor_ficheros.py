#!/usr/bin/env python3
"""Puente entre la página del stand y la carpeta de QA, sin pasar por Descargas (references/tecnicas-navegador.md §16).

    python3 scripts/servidor_ficheros.py --dir <carpeta de QA> --origin <dirección del stand> [--port 8765]

- GET  /<nombre>          entrega un fichero de la carpeta de QA (para subirlo a un control de la página).
- GET  /_ayudantes/<js>   entrega un ayudante de esta skill (intercepta-descargas.js, sube-fichero.js, sube-blob.js).
- POST /<nombre>          guarda en la carpeta de QA el cuerpo recibido (una descarga interceptada).

Solo escucha en 127.0.0.1 y solo atiende a las páginas del stand (`--origin`, repetible, EXACTO como lo enseña la barra
de direcciones: `localhost` y `127.0.0.1` son orígenes distintos): otra web abierta en el mismo navegador no puede leer ni
escribir en la carpeta, y un POST sin cabecera `Origin` se rechaza (para probarlo con curl, añade `-H "Origin: ..."`).
El nombre llega codificado en la dirección y se descodifica (espacios, ñ, tildes); se queda en su último tramo (sin
carpetas) y no puede empezar por punto. Ctrl+C para pararlo.
"""
import argparse
import http.server
import os
import socketserver
import sys
from urllib.parse import unquote

AYUDANTES = os.path.dirname(os.path.abspath(__file__))


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--dir", required=True, help="la carpeta de QA ({{qa_files_dir}})")
    p.add_argument("--origin", action="append", required=True,
                   help="dirección de las páginas del stand que pueden usarlo, p. ej. http://localhost:5005")
    p.add_argument("--port", type=int, default=8765)
    a = p.parse_args()
    carpeta = os.path.abspath(os.path.expanduser(a.dir))
    if not os.path.isdir(carpeta):
        sys.exit(f"La carpeta no existe: {carpeta}")
    origenes = {o.rstrip("/") for o in a.origin}

    class Puente(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kw):
            super().__init__(*args, directory=carpeta, **kw)

        def _origen_valido(self):
            origen = (self.headers.get("Origin") or "").rstrip("/")
            return origen in origenes, origen

        def end_headers(self):
            valido, origen = self._origen_valido()
            if valido:
                self.send_header("Access-Control-Allow-Origin", origen)
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
                self.send_header("Vary", "Origin")
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def do_OPTIONS(self):
            self.send_response(204 if self._origen_valido()[0] else 403)
            self.end_headers()

        def translate_path(self, path):
            ruta = unquote(path.split("?", 1)[0])
            if ruta.startswith("/_ayudantes/"):
                return os.path.join(AYUDANTES, os.path.basename(ruta))
            return os.path.join(carpeta, os.path.basename(ruta))

        def do_POST(self):
            if not self._origen_valido()[0]:
                self.send_response(403); self.end_headers(); return
            nombre = os.path.basename(unquote(self.path.split("?", 1)[0]))
            if not nombre or nombre.startswith("."):
                self.send_response(400); self.end_headers(); return
            largo = int(self.headers.get("Content-Length", 0))
            with open(os.path.join(carpeta, nombre), "wb") as f:
                f.write(self.rfile.read(largo))
            self.send_response(201); self.end_headers()
            print(f"Guardado {nombre} ({largo} bytes)", flush=True)

    socketserver.TCPServer.allow_reuse_address = True
    try:
        servidor = socketserver.TCPServer(("127.0.0.1", a.port), Puente)
    except OSError:
        sys.exit(f"El puerto {a.port} ya está ocupado (¿otro puente, o uno antiguo?): páralo o usa --port y "
                 f"window.__puente = 'http://127.0.0.1:<puerto>/' en la página.")
    with servidor as s:
        print(f"Puente en http://127.0.0.1:{a.port}/ → {carpeta} (orígenes: {', '.join(sorted(origenes))})", flush=True)
        s.serve_forever()


if __name__ == "__main__":
    main()
