# Which view the sheet opens

Rule: the exercise sheet picks the view from the exercise's **primary** muscle,
and it picks the view where that muscle actually has a shape. If the primary
muscle has no shape in the front view, open the back view. If it has no shape in
the back view, open the front view.

Two known cases where this decides the view:

- **triceps**: no shape on the front figure. A triceps exercise must open the
  back view or nothing lights.
- **traps**: no shape on the front figure (the paths that look like traps are the
  clavicle, classified as `structure`). A traps exercise must open the back view.

The full per-view list is in `COVERAGE.md`; the rule is mechanical there: front
only (abs, anterior-deltoid, biceps, chest, hip-flexors, lateral-deltoid,
obliques, quads, serratus, shins), back only (glutes, hamstrings, lats,
lower-back, posterior-deltoid, rhomboids, traps, triceps), both (adductors,
calves, forearms, neck).

If a future exercise names a primary muscle outside the app's 22 layers, or a
layer appears in neither view, do not fall back to the other view silently: show
the figure with nothing lit and say so.
