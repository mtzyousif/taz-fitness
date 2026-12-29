#!/usr/bin/env python3
"""Copy the release's credit text into lib/anatomy/attribution.json, verbatim.

The credit must never be retyped: it is taken from human-muscle-rig's NOTICE.md,
section "Attribution to reproduce", and written out unchanged. Run it whenever
the body is updated to a new release.

    python3 tools/copy-attribution.py path/to/human-muscle-rig.NOTICE.md
"""
import json, pathlib, re, sys

notice = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'human-muscle-rig.NOTICE.md').read_text()
m = re.search(r'## Attribution to reproduce(.*?)\n## ', notice, re.S)
if not m:
    sys.exit('no "Attribution to reproduce" section in that NOTICE.md')
block = m.group(1)
lines = [l.lstrip('>').strip() for l in block.strip().splitlines() if l.strip().startswith('>')]
if not lines:
    sys.exit('the section has no quoted credit line')
out = {
    "source": "human-muscle-rig 1.2.0, NOTICE.md, section 'Attribution to reproduce', copied verbatim by tools/copy-attribution.py",
    "licence": "CC BY 4.0",
    "shareAlike": False,
    "modified": False,
    "modificationNote": "Set modified to true, and say what changed, when we ship a mesh we edited - for example a hand skin carried over the fingers.",
    "lines": lines,
    "text": "\n\n".join(lines),
}
path = pathlib.Path('lib/anatomy/attribution.json')
path.write_text(json.dumps(out, indent=1) + "\n")
print(path, 'written,', len(lines), 'line(s)')
