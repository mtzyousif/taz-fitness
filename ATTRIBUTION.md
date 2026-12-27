# Attribution: the anatomy figure

The front and back muscle figure in `lib/taz/anatomy-figure.ts` is adapted from a file on
Wikimedia Commons.

- **Source:** "Muscles front and back" - https://commons.wikimedia.org/wiki/File:Muscles_front_and_back.svg
- **Author:** OpenStax & Tomas Kebert & umimeto.org
- **Licence:** Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0) -
  https://creativecommons.org/licenses/by-sa/4.0/
- **Licence as stated on the file page:** the page lists CC BY-SA 4.0 and states that the work
  may be shared and adapted, including commercially, provided the author is credited and the
  adapted version is released under the same licence.

## What was changed

The adapted version is not the original file. The changes are:

1. Split into two drawings, one figure per file (front and back), each cropped to its figure.
2. The anatomical head was replaced with a plain head, and the face muscles, the skull outline,
   the ear and a stray ear-shaped path were removed, so the drawing reads as a body diagram.
3. Every muscle path was grouped into one of the app's 22 muscle layers, each group named and
   addressable (`id="{prefix}-{layer}"`, `data-muscle="{layer}"`), so a single muscle can be
   highlighted. The grouping was decided by position in the drawing and checked one layer at a
   time against a render.
4. Colours are no longer in the artwork: the original flesh gradients and strokes were removed
   and the drawing now takes its colours from CSS custom properties in `app/anatomy.css`, so it
   follows the app theme and can show primary and secondary muscle states.
5. Unused gradients, filters, patterns and path effects were removed, and path coordinates were
   rounded to two decimals.

## Licence of the adapted version

This adapted version is released under **CC BY-SA 4.0**, the same licence as the original. If
you redistribute the figure, keep this file with it and keep the attribution and licence above.

The rest of the Taz Fitness code base is not affected by this licence and keeps its own terms.
