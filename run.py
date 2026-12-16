"""Start the local classroom app. Press Ctrl+C in this window to stop it."""
import argparse
import socket
import threading
import webbrowser

import uvicorn
from app.main import app


def serve():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with socket.socket() as listener:
        try:
            listener.bind(("127.0.0.1", args.port))
        except OSError:
            # Another application is using the usual port. Ask the OS for one.
            listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        url = f"http://127.0.0.1:{port}/"
        print(f"Recloser Lab is available at {url}", flush=True)
        if not args.no_browser:
            threading.Timer(1, webbrowser.open, args=(url,)).start()
        config = uvicorn.Config(app, host="127.0.0.1", port=port)
        uvicorn.Server(config).run(sockets=[listener])


if __name__ == "__main__":
    serve()
