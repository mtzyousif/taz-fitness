# Taz Fitness: demo video plan (Pi Next)

The plan to shoot to. Replaces the 20 Dec script, which predates the anatomy figure, the load
model and the local-install fix, and had no muscle-map beat.

Target 2:40, hard ceiling 3:00. One sitting, screen recording with live narration, shot alone.
Nothing here is recorded or published yet.

## What the hackathon asks

Source: https://minepi.com/pi-next/ , "Submission guidelines" then "Final app submission and
demo video" (read 27 Dec 2026).

- "Each team must make a demo video of the final version of its app. Post the video publicly on
  YouTube or another video platform, and include the link in the submission form. Keep it to 3
  minutes or less."
- The video should cover: what the app is and what it does; a walkthrough of its features and
  interface; who the app is for; the problem or need it addresses; and how Pi is part of the
  experience, such as Pi Sign-in or Pi payments.
- Due Tuesday 5 Jan 2027 11:59 PM PT, given on the page as Wednesday 6 Jan 2027 07:59 AM UTC,
  i.e. 09:59 Cairo. "Only one team member should submit each app", and you "Enter your SoloHost
  App ID where prompted".
- Every app must also have, in the form rather than the video: an English name, a logo that
  follows Pi's trademark guidelines, an accurate English description, preview images that show
  the interface, PiNet integration, and a privacy policy. SoloHost apps must also follow SoloHost
  publishing requirements; publishing there needs only the two YAML files
  (github.com/pi-node/solohost).

What the page does not say, so this plan does not assume it: no live demo, no pitch call, no
resolution, aspect ratio or subtitle rule, no limit beyond the 3 minutes. It says "publicly", so
unlisted does not satisfy the letter of it. It also says submission details are emailed to
registered participants, so the real form may carry fields the page does not show.

The rule that shapes the plan is "how Pi is part of the experience". This is a SoloHost app with
no Pi payments, and Pi sign-in cannot run from 127.0.0.1, where Pi Desktop serves it. The honest
answer has two halves and the video says both: it is distributed and run through Pi Desktop /
SoloHost on your own machine with no account and no server; and the same build opened in Pi
Browser goes through Pi sign-in and keeps your data with your Pi account.

## Which build the video shows (verified 27 Dec)

- ghcr holds tags 1.0.0 to 1.0.3. The compose file on `main` and on `review/submission-candidate`
  both pin `ghcr.io/mtzyousif/taz-fitness:1.0.3`, so a fresh SoloHost install made from that
  compose runs 1.0.3.
- Git tag `1.0.3` is commit `2e4be4a`, the tip of `main`.
- At that commit: the local-install bypass exists (`isLocalInstallHost`, so the app runs for real
  on 127.0.0.1 with no Pi gate), the coach interview and the "why this plan" reasons exist, and
  the drawn 22-layer anatomy figure exists.
- At that commit `lib/taz/load.ts` and `lib/taz/load-tables.ts` do not exist. The load model, the
  starting-load card and the weight log are not in 1.0.3, so the "log one set and the number
  becomes yours" loop cannot be filmed on it.
- `review/submission-candidate` is 58 commits ahead of `main`, 0 behind, 148 files changed, and
  carries the load tool, starting loads, the weight log, and the 3D anatomy stage with the
  muscle.fyi model and its clips.
- `anatomy-figure` (`a979e64`) is 3 commits ahead of `main`.
- The publish workflow runs on a published release, or a manual dispatch naming an existing git
  tag, and refuses to overwrite a tag already in the registry.

What repinning takes: merge the chosen branch into `main` (or tag its tip), publish a new release
such as 1.0.4 so CI builds and pushes the image, bump the image line in `docker-compose.yml` to
1.0.4, then paste the new compose into SoloHost. The one thing not visible from outside is the
text already stored in a SoloHost listing, if a listing exists yet.

Consequence for the shoot: record on the tag that will be submitted. A video of a build a judge
cannot install is a rules problem, not just a mismatch.

## The figure, either way

The exercise viewer prefers the 3D model when the browser can render it and falls back to the
drawn SVG figure when it cannot. Build 1.0.3 has no 3D assets, so today's install shows the drawn
figure; the 3D stage exists only on the submission candidate.

The figure beat below works on both. Only one sentence changes: on the drawn figure, "the figure
is anatomy, not a photo library"; on the 3D model, add "and it turns, so you can see the back of
the muscle you are working". If the 3D body still fails its own render filter (claw fingers,
groin crease, not reading as an athlete), shoot the drawn figure and stay off hand close-ups.

## Target length: 2:40, ceiling 3:00

3:00 is a hard cap, he shoots alone with no editor, and five required content items plus the
app's four proof moments do not fit in less. 2:40 leaves 20 seconds of slack for a slow tap or a
longer sentence and still lands under the cap. If he intends to edit, 2:30 is comfortable.

## The four moments that carry it

1. Seven questions become a week that shows its reasons. The difference from every generic plan
   app, and the one thing a judge can check by watching.
2. One movement with its anatomy lit: target muscles bright, assisting lighter, named the same
   way the plan names them. No stock photos, no GIFs.
3. The load line before and after one logged set: a stated population estimate, then his own
   number, rounded to the equipment he actually owns. "The coach reads the log", made visible.
   Needs a build that has the load model.
4. Arabic, right to left, across whole screens, from the same build that speaks six languages.
   Uniqueness and accessibility in one shot.

## Shot list

| Time | On screen | Said |
| --- | --- | --- |
| 0:00-0:08 | Pi Desktop app list, the Taz Fitness tile, click it, the app opens at 127.0.0.1 | "This is Taz Fitness. It runs on your own computer, inside Pi Desktop." |
| 0:08-0:40 | المساعد tab, "غيّر إجاباتي", answer goal = build muscle, 3 days, home with a band, 45 minutes, sleep 7 hours, no injuries; then أسبوعك, then "ليه الخطة دي" | "Seven questions: goal, days, equipment, session length, sleep, injuries, experience. It builds the week from the answers, and every line has a reason it can show: the split, the rep range, the volume for my level, the progression rule, the deload week." |
| 0:40-1:20 | التمارين, a slow scroll that shows the catalogue, then one compound lift: figure with target muscles lit, assisting lighter, the يعمل and يساعد labels, the back view, the equipment line | "Eighty-seven movements. Each one shows what it needs and which muscles do the work: the target muscles bright, the assisting ones lighter, and the same muscle names the plan uses. The figure is anatomy, not a photo library." |
| 1:20-1:55 | The exercise card before anything is logged: the load line that states it is an estimate. Log one set of five. The number becomes his own. Back out: the ring and the streak move | "Before I log anything, the number is a population estimate and it says so. I log one set, and from then on the suggestion is mine, rounded to the plates or the band I actually have. It reads the session, not a template." |
| 1:55-2:15 | حسابي, switch the language to Arabic, back to الرئيسية, then المساعد, so the flip is visible on whole screens | "The app is Arabic-first and right to left, and the same build speaks six languages. Nothing in the Arabic screens falls back to English." |
| 2:15-2:30 | Back to Home | "It is for people training at home with a band and a pair of dumbbells, who get either nothing or a generic plan, and for the coaches and clubs who hand plans out. Installed through SoloHost it runs entirely on your machine: no account, no server, no subscription. The same build in Pi Browser opens through Pi sign-in and keeps your data with your Pi account." |
| 2:30-2:40 | Home, the streak ring | "Taz Fitness. A plan you can argue with, because it shows its reasons." |

Narration in English, short sentences, because the judges are Pi's global team and the app's
English name and description are part of the submission. The Arabic is shown, not narrated. Four
answers on camera while the line says "seven" is fine and buys ten seconds.

## Leave out

The community tab and achievements, any premium or locked surface, nutrition and calorie numbers,
the body-shape band, the injury severity detail (one line of "general guidance, not medical
advice" is enough if injuries are mentioned at all), any 3D camera tour if the model is shaky,
any close-up of hands, and the whole build story. Do not say "AI", do not imply Pi payments or
cloud sync, and do not read menus.

## True in the app before recording starts

1. The build he installs is the build he submits. On that exact tag, confirm: the 87-movement
   list, the figure with يعمل and يساعد labels, "ليه الخطة دي", one-tap set logging that moves the
   ring and the streak, the load card's estimate-to-own-number switch (only if that build has the
   load model), and the Arabic switch surviving a reload.
2. The figure on camera is decided: drawn figure, or 3D if the build and the browser give it and
   it passes its render filter.
3. State is fresh: an un-onboarded profile for the interview, an unlogged exercise for the load
   beat, and he knows how to clear the browser's localStorage so a retake is possible.
4. The SoloHost package is added, the app installed and opened once before recording, so the
   first paint is fast on camera.
5. Do Not Disturb on, notifications off, clock hidden if the phone allows, recording at 1080p or
   better, cursor visible, browser zoom sized so the Arabic text is legible at 1080p.
6. Quiet room, and he plays back the first 10 seconds to check the audio level before going on.
7. The video is posted publicly on YouTube, uploaded by 1 Jan, with the link in hand for the
   2 Jan filing.

## Where a second take is unavoidable

Beats 1 and 3 mutate state: the interview is answered once per profile, and the load line
switches on the first logged set. Expect three to five takes of each, and do not run them
adjacent in one continuous take. The language switch may reload the page, which is the one place
a splice is likely; cut on the flip. The rest (the list scroll, the figure, the close) is one take
each.

If his spoken English is a worry, capture the screen silently first and narrate over the playback
in a second pass, so a stumble costs the audio only.
