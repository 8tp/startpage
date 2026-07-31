#!/usr/bin/env python3
"""Add a brand icon to the startpage's icon registry.

Fetches the monochrome glyph from simple-icons and (optionally) a full-color
logo from any Iconify set, then wires both into assets/icons.js so a link with
`icon: "<key>"` in the config just works.

Usage:
  tools/fetch-icon.py <key> [--slug SIMPLE_ICONS_SLUG] [--color SET:NAME]

Examples:
  tools/fetch-icon.py spotify
  tools/fetch-icon.py hn --slug ycombinator --color logos:ycombinator
  tools/fetch-icon.py plex --color selfhst:plex

Find slugs at https://simpleicons.org and color logos at https://icones.js.org.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICONS_JS = ROOT / "assets" / "icons.js"
LOGOS_DIR = ROOT / "assets" / "logos"


def fetch(url: str) -> str:
    result = subprocess.run(
        ["curl", "-sf", "--max-time", "20", url], capture_output=True, text=True
    )
    if result.returncode != 0:
        return ""
    return result.stdout


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("key", help="icon key used in config (e.g. 'spotify')")
    parser.add_argument("--slug", help="simple-icons slug if different from key")
    parser.add_argument("--color", metavar="SET:NAME", help="Iconify color logo (e.g. logos:spotify-icon)")
    args = parser.parse_args()

    key = args.key.lower()
    if not re.fullmatch(r"[a-z0-9-]+", key):
        print(f"key must be lowercase letters/digits/hyphens, got: {key}")
        return 1

    src = ICONS_JS.read_text()
    mono_d = None
    color_saved = False

    # --- Monochrome glyph from simple-icons (CDN, no auth) ---
    slug = (args.slug or key).lower().replace("-", "")
    svg = fetch(f"https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/{slug}.svg")
    if svg:
        match = re.search(r'<path[^>]*\bd="([^"]+)"', svg)
        if match:
            mono_d = match.group(1)
    if mono_d:
        if re.search(rf"^  {re.escape(key)}:$", src, re.M):
            print(f"mono: '{key}' already present — leaving as is")
        else:
            entry = f"  {key}:\n    {json.dumps(mono_d)},\n"
            src = src.replace(
                "window.STARTPAGE_ICONS = {\n", "window.STARTPAGE_ICONS = {\n" + entry
            )
            print(f"mono: added '{key}' from simple-icons/{slug}")
    else:
        print(f"mono: no simple-icons glyph for '{slug}' (page will use the color logo if provided)")

    # --- Optional full-color logo from Iconify ---
    if args.color:
        icon_set, _, name = args.color.partition(":")
        svg = fetch(f"https://api.iconify.design/{icon_set}/{name}.svg")
        if svg and "<svg" in svg:
            LOGOS_DIR.mkdir(parents=True, exist_ok=True)
            (LOGOS_DIR / f"{key}.svg").write_text(svg)
            color_saved = True
            print(f"color: saved assets/logos/{key}.svg from {args.color}")
        else:
            print(f"color: {args.color} not found on Iconify")

    if color_saved:
        def add_key(match: re.Match) -> str:
            keys = set(json.loads(match.group(1)))
            keys.add(key)
            return "window.STARTPAGE_COLOR_LOGOS = " + json.dumps(sorted(keys)) + ";"

        src = re.sub(r"window\.STARTPAGE_COLOR_LOGOS = (\[[^\]]*\]);", add_key, src)

    if not mono_d and not color_saved:
        print("nothing fetched — check the slug/logo names")
        return 1

    ICONS_JS.write_text(src)
    print(f"done — use icon: \"{key}\" in your config")
    return 0


if __name__ == "__main__":
    sys.exit(main())
