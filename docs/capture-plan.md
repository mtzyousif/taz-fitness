# Demo video: capture plan (v7, the bodyweight week, twelve chosen)

Status: not started, nothing shot. Written 29 Dec 09:56, revised 09:57 after the superman substitution and the two approximate clips. The set is the seeded beginner home week - fifteen slots, fifteen distinct exercises, five training days, no repeats - confirmed from buildWeekPlan on a fresh profile.

## The week as it comes

day 0: pushup, squat, plank
day 1: jumpingjack, glutebridge, bandrow
day 2: chairdip, superman, calfraise
day 4: deadbug, gobletsquat, dbrow
day 5: inclinpushup, stepup, closegrippushup

## The twelve

squat, pushup, plank, glutebridge, bandrow, chairdip, jumpingjack, deadbug, gobletsquat, dbrow, stepup, closegrippushup.

Three were dropped from the fifteen and one substituted:
- jumpingjack is in on the substitution: superman has no 3D clip at all and falls back to a flat SVG figure, so a shot of it would be a 2D drawing among eleven 3D renders. jumpingjack has a real clip, is in the default week, and gives the set a full-body dynamic movement it otherwise lacks. It goes in the library beat, not in a hero beat, because it has no target-muscle story.
- calfraise dropped: smallest muscle group in the week, least visible at 269 px, no prop.
- inclinpushup dropped: the third of four push movements, and the block it uses is already shown by stepup.

| # | id | Family | Prop | What the shot proves | Note |
|---|---|---|---|---|---|
| 1 | squat | squat | none | feet planted, whole body, nothing to hide behind | exact |
| 2 | pushup | press | none | chest and triceps as the target on the floor | exact |
| 3 | plank | core | none | the trunk held, no drift | exact |
| 4 | glutebridge | hinge | none | the hip extending, glutes as the target | exact |
| 5 | bandrow | pull | band | the band reading as a band, the back as the target | exact |
| 6 | chairdip | arms | dip station | the dip station reading correctly, triceps close | approximate clip: plays dips, app will say "closest clip: dips" |
| 7 | jumpingjack | full body | none | a dynamic whole-body movement, real clip | exact |
| 8 | deadbug | core | none | the trunk held while the limbs move | exact |
| 9 | gobletsquat | squat | dumbbell | the bell held at the chest, the second squat | exact |
| 10 | dbrow | pull | dumbbell | the bell in hand, the back as the target | exact |
| 11 | stepup | lunge | block | the block reading as a block, one leg's target | exact |
| 12 | closegrippushup | press | none | a second push with a different target | approximate clip: plays the plain push-up |

Captioning rule: if any exercise is captioned on screen, use the app's own wording, including the approximation marker where the app uses one. Never caption chairdip or closegrippushup as if the clip were exact. The simplest way to stay honest is to caption nothing in the library beat and let the app's own UI do the naming in beat 5.

Families: squat 1 and 9, press 2 and 12, pull 5 and 10, hinge 4, arms 6, lunge 11, core 3 and 8, full body 7. Every prop we have built appears: band, dip station, block, dumbbell. There is no machine in this week and no gym beat is claimed.

## Structure, six beats

1. Cold open, 6-8 s. Squat, one rep, static camera, no UI, no overlay. The "is it real" test.
2. The body, 12-15 s. Same clip, one slow orbit of about 30 degrees, no overlay, no cuts, same lighting. Cut the orbit short rather than pass the angle where the armpit plate is most visible.
3. The muscles mean something, 20 s. Pushup against glutebridge - chest against glutes in one cut is unmistakable. About 4 s each with the highlight on, cut between them, then back to the pushup for 3 s. The change is the proof; a glow alone reads as a filter.
4. The library, 18-20 s. The other nine at about 2 s each, hard cuts on the beat.
5. The app, 20-25 s. Arabic RTL sheet, sets and reps logging, a reload that keeps the log, the plan, inside a phone frame.
6. Close, 8-10 s. Name, one line.

## Camera

- Four presets in code at c174d20: front, side, three-quarter, three-quarter from the other side.
- Elevation 15-20 degrees above the figure.
- 50-70 mm full-frame equivalent; no wide angle.
- Figure fills 75-85 per cent of frame height, with the prop that matters visible at both ends of the movement.
- No orbit during a rep except the deliberate orbit in beat 2.
- One lighting setup and one background across every shot.

## Record order, by dependency

The grip is done - closed at 9:27 at 2b9eedf on try/goblet-squat - so nothing waits on grip work, only on a build that contains it, which is the merge.

Wave A, shoot now, as the fallback cut - eight of the twelve and the whole app beat:
- 1 squat, 2 pushup, 3 plank, 4 glutebridge, 7 jumpingjack, 8 deadbug, 12 closegrippushup, 11 stepup
- plus all of beat 5
- Caveat governing this wave: a flat plate of geometry stands proud under each armpit and shows in any upper-body frame at 390, which includes the squat, the pushups and the jumping jack. Gate is 2 January; fallback is shipping what we have. Frame so the shoulder is not the subject, and do not let a Wave A shot be load-bearing for the final cut.

Wave B, after the merge - the four where a hand closes on a prop:
- 5 bandrow (band handle), 6 chairdip (dip station bars), 9 gobletsquat (dumbbell), 10 dbrow (dumbbell)
- Chairdip first: fixed parallel bars, the least demanding of the four.

Wave C, after the merge and after B: any shot showing the shorts, the palette or a camera preset that changes. Record last from the tagged build and re-record only the affected shots.

## What must land, and what to skip

Must land:
- One continuous 10-15 second rep with the camera moving. Judges discount cuts.
- The highlight changing with the exercise, in the same shot or on an immediate cut.
- Planted feet, and hands that are actually on what they are meant to hold.
- The app in a phone frame at least once, so it reads as a product rather than a render.

Can skip:
- The exercise count. A claim, not a proof.
- Close anatomical detail; at video size it reads as noise.
- The coach figure and the drawn coaching overlay; neither is in the build and neither is needed for the two points.
- Voice-over. On-screen Arabic is enough and cheaper to get right.
