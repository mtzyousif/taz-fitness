# Run from the repo root. Every edit must match exactly once, otherwise nothing is written.
import pathlib, sys
STAGE, VIEWER, LIC = 'components/taz/anatomy-stage.tsx', 'components/taz/anatomy-viewer.tsx', 'public/anatomy/LICENSE-model.md'
text = {p: pathlib.Path(p).read_text() for p in (STAGE, VIEWER, LIC)}
if 'MhViewer' in text[STAGE]: sys.exit('STOP: the stage already mentions MhViewer. git checkout the three files first.')
def rep(p, a, b):
    if text[p].count(a) != 1: sys.exit(f'STOP, nothing written: {p}: expected one match for {a!r}')
    text[p] = text[p].replace(a, b)
rep(STAGE, 'export type StageMode', '''const MhViewer = dynamic(
  () => import("@/components/taz/mh-viewer").then((module) => module.MhViewer),
  { ssr: false, loading: () => null },
)

/** clips the MakeHuman viewer plays; every other clip stays on AnatomyViewer */
const MH_SLUGS = new Set(["goblet-squat"])

export type StageMode''')
rep(STAGE, '  const [reason, setReason] = React.useState<string | null>(null)\n',
    '  const [reason, setReason] = React.useState<string | null>(null)\n  const [mhFailed, setMhFailed] = React.useState(false)\n')
rep(STAGE, '      <AnatomyViewer\n', '''      {!mhFailed && MH_SLUGS.has(clipForExercise(exerciseId)?.slug ?? "") ? (
        <MhViewer
          exerciseId={exerciseId} view={view} primary={primary} secondary={secondary} playing={playing} slow={slow}
          zoom={zoom} startAt={startAt} onClip={onClip} className="h-full w-full"
          onError={(message: string) => { console.warn("MakeHuman viewer failed, using AnatomyViewer:", message); setMhFailed(true) }}
        />
      ) : (
      <AnatomyViewer
''')
rep(STAGE, '        className="h-full w-full"\n      />\n', '        className="h-full w-full"\n      />\n      )}\n')
for f in ('shell-muscles.bin', 'shell-layers.json'):
    rep(VIEWER, f'fetch("/anatomy/{f}")', f'fetch(asset("/anatomy/{f}"))')
text[LIC] += '\n## athlete-goblet-squat.glb\nBody: MakeHuman / MPFB2 assets (CC0). Motion: adapted from the muscle.fyi goblet-squat clip (CC BY-SA 4.0). This file is shared under CC BY-SA 4.0.\n'
for p, t in text.items(): pathlib.Path(p).write_text(t)
print('APPLIED')

