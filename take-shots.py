#!/usr/bin/env python3
"""Capture the four dossier screenshots from the real game in headless Chrome.

Serves game/ with node serve.ts, opens each ?shot= scene (seed 15) at a
1280x720 viewport, screenshots the canvas element as JPEG, and asserts the
entry rules: every shot <= 256 KiB, zero page errors, zero requests leaving
localhost. Scenes are deterministic, so re-running reproduces the same frames.
"""

import json
import os
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = 8137
MAX_BYTES = 262144

with open(os.path.join(ROOT, "shots.json")) as f:
    SPEC = json.load(f)


def wait_server(proc):
    for _ in range(100):
        try:
            with urllib.request.urlopen(f"http://localhost:{PORT}/", timeout=1) as r:
                if r.status == 200:
                    return
        except Exception:
            if proc.poll() is not None:
                raise RuntimeError("serve.ts exited early")
            time.sleep(0.1)
    raise RuntimeError("server did not come up")


def main():
    env = dict(os.environ, PORT=str(PORT))
    proc = subprocess.Popen(
        ["node", "serve.ts"], cwd=ROOT, env=env,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        wait_server(proc)
        out_dir = os.path.join(ROOT, "screenshots")
        os.makedirs(out_dir, exist_ok=True)
        failures = []
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            errors = []
            external = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: external.append(r.url) if not r.url.startswith(f"http://localhost:{PORT}") else None)
            for shot in SPEC["shots"]:
                url = f"http://localhost:{PORT}/?shot={shot['name']}&seed={SPEC['seed']}"
                page.goto(url, wait_until="networkidle")
                page.wait_for_timeout(700)
                canvas = page.locator("#game")
                path = os.path.join(out_dir, shot["file"])
                canvas.screenshot(path=path, type="jpeg", quality=88)
                size = os.path.getsize(path)
                ok = size <= MAX_BYTES
                print(f"{shot['file']}: {size} bytes {'OK' if ok else 'OVER 256 KiB'}")
                if not ok:
                    failures.append(shot["file"])
            browser.close()
        if errors:
            failures.append(f"page errors: {errors}")
        if external:
            failures.append(f"external requests: {external}")
        if failures:
            print("FAILED:", failures)
            sys.exit(1)
        print("All screenshots within caps; zero page errors; zero external requests.")
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    main()
