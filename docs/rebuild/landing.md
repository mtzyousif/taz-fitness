# How the rebuild lands

**This branch does not land by being merged into main.** Written 30 December 2026, while the branch
is 363 files and about 92,000 lines away from main and descends from a body-corrections base rather
than from main's tip. That distance is mostly the rebuild's own working material - member sources,
measurement tools, renders, vendored geometry - and it is not a problem in itself. It becomes one the
moment somebody schedules `git merge rebuild/body-v3` into main, because that would carry the whole
lineage in with it.

## The landing, when it comes

The rebuild lands as **deliverables cherry-picked onto a branch cut from main**:

- `docs/rebuild/body-rules-v1.md` - the specification
- `docs/rebuild/member-handoff.md` - the tagging and ownership contract
- `tools/rebuild/measure_body.py` and `tools/rebuild/landmarks.json` - the ruler and its registry
- `tools/rebuild/clip_rom.mjs` - the clip range measurement
- the member GLBs, as each one passes its gates
- the assembled body, when it passes the acceptance test

Each of those is a small, reviewable change against main. None of them needs the lineage that
produced it, and the history of that lineage stays where it is, in this branch, as the record of how
the body was made.

## What not to do

- Do not merge this branch into main.
- Do not rebase this branch onto main to "make it mergeable" - that rewrites the record and gains
  nothing the cherry-pick does not.
- Do not delete the extra tree to shrink the diff. The member builders are producing files that have
  no counterpart on main yet; most of the distance is that, and it resolves itself as the
  deliverables land one at a time.

The one thing that is not negotiable in any landing: `LICENSE` stays at the root. It is his
condition on the work, and it is why this branch carries it even though the bundle that produced the
branch did not.
