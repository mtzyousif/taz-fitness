# Render harness

The three.js + puppeteer rig that produced every frame in `docs/anatomy-3d.md`'s work: the
muscle body in the app's own stage size (378x320 CSS, 269 px body), with the goblet squat clip,
the MeshGrip finger solve, the bell placed by the palm anchor, and the derived skin shell.

It is a harness, not the app. The app's viewer is `components/taz/anatomy-viewer.tsx` on
`try/goblet-squat`, which draws the old body.

## Running it

    npm i three puppeteer-core
    python3 -m http.server 8099 --bind 127.0.0.1 &   # from this directory
    node shot.mjs shots.json /path/out

`shots.json` is a list of `{name, url, w, h, dpr}`; each url is `retarget2.html?` with the
parameters below. `geo.mjs <url>` prints the measured numbers for one frame instead of an image.

## The parameters that matter

    ft=2.0            time in the clip, seconds (goblet squat is 3.417 s)
    gripfile=model/goblet-74.json   finger solve + prop placement (localQuats, seatMatrix, anchor)
    upright=1         stage 2: turn the wrist so the bell's axis is vertical, and record the angle
    bodyskin=1        derive a skin shell from the muscle surface
      skinoffset=0.006   metres, 5-7 is the usable band on this body
      smooth=2           Laplacian passes over welded vertices
      skipexisting=1     leave the model's own head, hands and feet to their own surfaces
      skinopacity=0.5    0.5-0.7 keeps the lit muscle readable
      skincolor=%23c79a78
    realpalette=1     use the release's own palette.png instead of the painted one
    decimate=0.006    vertex-clustering decimation, cell in metres

## What it does not do

It is not the app's compositing, and its lighting is a three-point rig of its own. Judge look
here, judge integration in the app.
