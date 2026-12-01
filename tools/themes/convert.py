#!/usr/bin/env python3
"""Converts gpui-component theme families into NSH theme files.

Usage: tools/themes/convert.py <gpui-starter>/themes themes/presets
Each family becomes one file with a light and/or a dark section in NSH's
shadcn token names; a family with one mode only gets that section alone.
"""
import json, os, re, sys

def hexa(c):
    c = c.strip()
    if not re.fullmatch(r"#[0-9a-fA-F]{3,8}", c):
        return None
    return c.lower()

def solid(c):
    # Drop alpha: shadcn surfaces are opaque.
    return c[:7] if c and len(c) == 9 else c

def tokens(colors):
    g = lambda *keys: next((hexa(colors[k]) for k in keys if k in colors and hexa(colors[k])), None)
    bg, fg = g("background"), g("foreground")
    primary = g("primary.background", "accent.foreground", "link") or fg
    out = {
        "background": bg,
        "foreground": fg,
        "card": g("list.even.background", "popover.background", "background"),
        "card-foreground": fg,
        "popover": g("popover.background", "list.even.background", "background"),
        "popover-foreground": g("popover.foreground", "foreground"),
        "primary": primary,
        "primary-foreground": g("primary.foreground", "background"),
        "secondary": g("secondary.background", "muted.background"),
        "secondary-foreground": g("secondary.foreground", "foreground"),
        "muted": g("muted.background", "secondary.background"),
        "muted-foreground": g("muted.foreground", "tab.foreground", "foreground"),
        "accent": g("accent.background", "secondary.hover.background", "secondary.background"),
        "accent-foreground": g("accent.foreground", "foreground"),
        "destructive": g("danger.background", "base.red"),
        "border": g("border"),
        "input": g("input.border", "border"),
        "ring": g("ring", "primary.background"),
        "sidebar": g("sidebar.background", "title_bar.background", "tab_bar.background", "background"),
        "sidebar-foreground": g("sidebar.foreground", "foreground"),
        "sidebar-primary": primary,
        "sidebar-primary-foreground": g("primary.foreground", "background"),
        "sidebar-accent": g("sidebar.accent.background", "accent.background", "secondary.background"),
        "sidebar-accent-foreground": g("sidebar.accent.foreground", "foreground"),
        "sidebar-border": g("sidebar.border", "title_bar.border", "border"),
        "sidebar-ring": g("ring", "primary.background"),
        "success": g("success.background", "base.green"),
        "warning": g("warning.background", "base.yellow"),
        "info": g("info.background", "base.blue"),
        "up": g("base.green", "success.background"),
        "down": g("base.red", "danger.background"),
        "chart-1": primary,
        "chart-2": g("base.cyan", "base.blue"),
        "chart-3": g("base.green"),
        "chart-4": g("base.yellow"),
        "chart-5": g("base.magenta", "base.red"),
    }
    out = {k: solid(v) for k, v in out.items() if v}
    for key in ("success", "warning", "info"):
        if key in out:
            out[f"{key}-foreground"] = out.get("background")
    return out

def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    # Two families are the two modes of one high-contrast theme.
    pairs = {"high-contrast-light.json": "high-contrast", "high-contrast-dark.json": "high-contrast"}
    families = {}
    for name in sorted(os.listdir(src)):
        if not name.endswith(".json"):
            continue
        fam = json.load(open(os.path.join(src, name)))
        slug = pairs.get(name, name[:-5])
        entry = families.setdefault(slug, {})
        for variant in fam["themes"]:
            mode = variant["mode"]
            # The first variant of a mode wins (Catppuccin Frappe over Mocha is fine either way).
            entry.setdefault(mode, tokens(variant["colors"]))
    for slug, modes in families.items():
        doc = {"cssVars": {m: modes[m] for m in ("light", "dark") if m in modes}}
        with open(os.path.join(dst, f"{slug}.json"), "w") as f:
            json.dump(doc, f, indent=2)
            f.write("\n")
        print(slug, sorted(modes))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
