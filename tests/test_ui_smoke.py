#!/usr/bin/env python3
"""Playwright end-to-end UI & HTTP API smoke test for WhatXWords."""

import json
import os
import struct
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

PORT = 18089
BASE = f"http://localhost:{PORT}"


def wait_for_server(timeout=15):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{BASE}/api/health", timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def test_http_endpoints():
    # 1. /api/encode
    with urllib.request.urlopen(f"{BASE}/api/encode?lat=51.505476&lng=-0.075405") as r:
        assert r.status == 200
        assert "max-age=3600" in r.headers.get("Cache-Control", "")
        data = json.loads(r.read().decode())
        assert set(data.keys()) == {"w6f", "w3f", "w5", "w5s", "w2g"}
        w6f_words = data["w6f"]["words"]

    # 2. /api/decode
    with urllib.request.urlopen(f"{BASE}/api/decode?q={w6f_words}") as r:
        assert r.status == 200
        decoded = json.loads(r.read().decode())
        assert decoded["status"] == "valid"
        assert decoded["result"]["words"] == w6f_words

    # 3. /og.svg (must contain exact Plus Code, never 'undefined')
    with urllib.request.urlopen(f"{BASE}/og.svg?q={w6f_words}&label=Tower+Bridge") as r:
        assert r.status == 200
        assert "image/svg+xml" in r.headers.get("Content-Type", "")
        svg = r.read().decode()
        assert "<svg" in svg and "Tower Bridge" in svg
        assert "undefined" not in svg
        assert "9C3XGW4F+5RX" in svg
        for tok in w6f_words.split("."):
            assert tok in svg

    # 4. /og.png (valid 1200x630 raster PNG)
    with urllib.request.urlopen(f"{BASE}/og.png?q={w6f_words}&label=Tower+Bridge") as r:
        assert r.status == 200
        assert "image/png" in r.headers.get("Content-Type", "")
        assert "max-age=86400" in r.headers.get("Cache-Control", "")
        png = r.read()
        assert png[:8] == b"\x89PNG\r\n\x1a\n", "Invalid PNG magic bytes"
        width, height = struct.unpack(">II", png[16:24])
        assert (width, height) == (1200, 630), f"Unexpected PNG size: {(width, height)}"

    # 5. Dynamic OG HTML injection on /?w= points to /og.png
    with urllib.request.urlopen(f"{BASE}/?w={w6f_words}&label=Tower+Bridge") as r:
        assert r.status == 200
        html = r.read().decode()
        assert f'property="og:title" content="{w6f_words}' in html
        assert "/og.png?q=" in html
        assert 'property="og:image:type" content="image/png"' in html
        assert 'name="twitter:card" content="summary_large_image"' in html

    print("PASS: HTTP API, /og.svg, 1200x630 /og.png, and dynamic OG meta tags verified")
    return w6f_words


def run_browser_smoke(sample_words):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []

        # Desktop 1440x900
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda err: errors.append(f"desktop pageerror: {err}"))

        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_selector("main")

        # Switch all 5 modes
        for tab_name in ["6w Funny", "3w Roast", "5w Heal", "5w Scene", "2w Coarse"]:
            page.get_by_role("tab", name=tab_name).click()
            assert page.get_by_role("tab", name=tab_name).get_attribute("aria-selected") == "true"

        # Toggle Community Map Pins button on desktop rail
        pins_btn = page.get_by_role("button", name="Toggle community funny pins on map")
        pins_btn.click()
        assert pins_btn.get_attribute("aria-pressed") == "true"
        pins_btn.click()
        assert pins_btn.get_attribute("aria-pressed") == "false"

        # Open Share & Portable Card dialog and switch tabs
        page.get_by_role("button", name="Share PNG card or QR code").click()
        page.get_by_role("heading", name="Share & Portable Card").wait_for()
        page.get_by_role("tab", name="Offline QR & Print").click()
        page.get_by_role("button", name="Done").click()

        # Open Hall of Funny Spots -> jump into Phrase Finder -> spin & fly
        page.get_by_role("button", name="Hall").click()
        page.get_by_role("heading", name="Hall of Funny Spots").wait_for()
        assert page.get_by_text("Curated Atlas Showcase").is_visible()
        page.get_by_role("button", name="Find a Phrase").click()
        page.get_by_role("heading", name="Where on Earth Is This Phrase?").wait_for()
        page.get_by_role("tab", name="3w Roast (150³ combos)").click()
        page.get_by_role("button", name="Spin Random Valid Phrase").click()
        page.get_by_role("button", name="Fly to This Spot").click()
        page.get_by_text("Phrase:").wait_for()

        # Open More drawer -> API Docs -> test /og.png live
        page.get_by_role("button", name="Show more actions").click()
        page.get_by_role("button", name="API Docs & Spec").click()
        page.get_by_role("heading", name="Open Spec & HTTP API").wait_for()
        page.get_by_role("tab", name="/og.png").click()
        page.get_by_role("button", name="Try live").click()
        page.get_by_text("1200×630 image/png").wait_for(timeout=5000)
        page.keyboard.press("Escape")

        # Deep-link query param loads exact shared pin
        page.goto(f"{BASE}/?w={sample_words}&label=Custom+Test+Spot", wait_until="domcontentloaded")
        page.get_by_text("Custom Test Spot").wait_for()

        # /docs route auto-opens API Docs modal
        page.goto(f"{BASE}/docs", wait_until="domcontentloaded")
        page.get_by_role("heading", name="Open Spec & HTTP API").wait_for()
        ctx.close()

        # Mobile 390x844
        mctx = browser.new_context(viewport={"width": 390, "height": 844})
        mpage = mctx.new_page()
        mpage.on("pageerror", lambda err: errors.append(f"mobile pageerror: {err}"))
        mpage.goto(BASE, wait_until="domcontentloaded")
        mpage.wait_for_selector("main")

        overflow = mpage.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        assert not overflow, "Mobile 390px horizontal overflow detected!"

        xlab_box = mpage.get_by_role("button", name="X-Lab").bounding_box()
        assert xlab_box and xlab_box["height"] <= 52, f"X-Lab wrapped on mobile: {xlab_box}"

        mctx.close()
        browser.close()

        assert not errors, f"Uncaught page errors: {errors}"
        print("PASS: Desktop (1440x900) & Mobile (390x844) Playwright UI smoke tests passed")


def main():
    env = {**os.environ, "PORT": str(PORT)}
    proc = subprocess.Popen(
        ["node", "server.js"],
        cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        if not wait_for_server():
            out, err = proc.communicate(timeout=2)
            print("Server failed to start:", out.decode(), err.decode(), file=sys.stderr)
            sys.exit(1)
        words = test_http_endpoints()
        run_browser_smoke(words)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()
