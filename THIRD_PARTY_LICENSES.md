# Third-party licences

Code in this repository that was **written by somebody else** and ported or
vendored here, with the licence it came under.

This is not the dependency list. Installed packages are governed by
`pnpm-lock.yaml` and checked on every run by `pnpm licence-check`, which
enforces non-negotiable 10's allow-list. This file covers the other case: source
we copied or translated, which a lockfile cannot see.

---

## Uplika agent plugin — MIT

| | |
|---|---|
| Source | `github.com/uplika/uplika-plugin` |
| Commit | `0f5475e7e5482a9bc7c0a831e41677c52c630f6f` |
| Copyright | © 2026 Uplika (이화 STRING) |
| Licence | MIT |
| Ported to | `apps/web/lib/uplika/` |
| Licence text | [`apps/web/lib/uplika/LICENSE`](apps/web/lib/uplika/LICENSE) |

Four Python scripts translated into TypeScript — `hookscore.py`, `beats.py`,
`humanize.py` (with its `slop.json` lexicon) and `caption.py`. The plugin
itself is **not installed**, nothing calls `api.uplika.com`, and no plugin
runtime is vendored. No dependency was added to this repository by the port.

Reference documents from the same commit are copied verbatim, unmodified, to
`docs/plan/reference/uplika/` — `skills/automations/SKILL.md` and
`skills/publish/references/*.md`. They are reference material: nothing reads
them and no behaviour follows from them.

`apps/web/lib/uplika/README.md` records what changed in the port and the two
boundaries the ported code works inside.

### MIT

```
MIT License

Copyright (c) 2026 Uplika (이화 STRING)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
