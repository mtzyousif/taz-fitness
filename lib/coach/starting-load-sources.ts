/**
 * Where every starting-load claim comes from.
 *
 * The rule this file exists for: the app does not invent a kilogram. A starting number is
 * either the equipment's own standard weight (a bar, the lightest dumbbell on a rack), or a
 * published estimate the load model already ships, or it is not a number at all and the card
 * hands the user a calibration. Every rule that produces one of those is cited here, with the
 * exact claim it supports, so the card can print the source and a reviewer can check it.
 *
 * `tools/starting-load-check.mjs` fails the build when a source id used by the module is
 * missing from this registry, when a registry entry has no URL, or when a claim is empty.
 */

export type StartingSourceId =
  | "acsm_2026"
  | "acsm_2009"
  | "nsca_older_2019"
  | "iwf_bar"
  | "stronglifts_start"
  | "dumbbell_rack"
  | "machine_stack"

export interface StartingSource {
  id: StartingSourceId
  /** short label for the card's source line */
  label: string
  title: string
  publisher: string
  year: number
  url: string
  /** the exact claim this source is cited for, in one line */
  claim: string
}

export const STARTING_SOURCES: Record<StartingSourceId, StartingSource> = {
  acsm_2026: {
    id: "acsm_2026",
    label: "ACSM 2026",
    title:
      "Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews (ACSM Position Stand)",
    publisher: "American College of Sports Medicine, Medicine & Science in Sports & Exercise 58(4):851-872",
    year: 2026,
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/",
    claim:
      "Updates the 2009 stand. Hypertrophy is not affected by load from 30% to 100% of 1RM, by machine versus free-weight training, or by single- versus multi-joint exercise, and training to failure does not change the outcome. A light, sub-failure first session therefore costs nothing, which is what makes a calibration start safe.",
  },
  acsm_2009: {
    id: "acsm_2009",
    label: "ACSM 2009",
    title: "Progression Models in Resistance Training for Healthy Adults (Position Stand)",
    publisher: "American College of Sports Medicine, Medicine & Science in Sports & Exercise 41(3):687-708",
    year: 2009,
    url: "https://pubmed.ncbi.nlm.nih.gov/19204579/",
    claim:
      "Novice (untrained) training: loads that correspond to an 8-12 RM. When training at a specific RM load, increase the load 2-10% once the current load can be done for one to two repetitions over the target, with the smaller percentage for small muscles and the larger for large muscles.",
  },
  nsca_older_2019: {
    id: "nsca_older_2019",
    label: "NSCA 2019",
    title: "Resistance Training for Older Adults: Position Statement From the National Strength and Conditioning Association",
    publisher: "NSCA, Journal of Strength and Conditioning Research 33(8):2019-2052",
    year: 2019,
    url: "https://pubmed.ncbi.nlm.nih.gov/31343601/",
    claim:
      "Beginners should begin at a resistance that is tolerated and avoid sets taken to failure, progressing toward 70-85% of 1RM over time; beginners, frail older adults and people with functional limitations benefit from machine-based resistance training.",
  },
  iwf_bar: {
    id: "iwf_bar",
    label: "IWF",
    title: "Equipment - barbell specifications",
    publisher: "International Weightlifting Federation",
    year: 2026,
    url: "https://iwf.sport/weightlifting_/equipment/",
    claim:
      "The men's competition bar weighs 20 kg and the women's bar weighs 15 kg: a barbell has a standard weight, and gyms also hold lighter bars, so the app names no single bar as a beginner's weight.",
  },
  stronglifts_start: {
    id: "stronglifts_start",
    label: "StrongLifts 5x5",
    title: "StrongLifts 5x5 Workout Program: Quick Start Guide",
    publisher: "StrongLifts",
    year: 2024,
    url: "https://stronglifts.com/stronglifts-5x5/workout-program/",
    claim:
      "A standard novice barbell programme rehearses the squat, bench press and overhead press with the empty bar, adds weight once that is easy, and tells the lifter to use a lighter bar or a pair of dumbbells when the empty bar is too heavy - a ramp, not a prescription of 20 kg as a working weight.",
  },
  dumbbell_rack: {
    id: "dumbbell_rack",
    label: "Skelcore",
    title: "What's the Industry Standard for a Commercial Dumbbell Set's Weight Range and Increments?",
    publisher: "Skelcore",
    year: 2025,
    url: "https://www.skelcore.com/guides/whats-industry-standard-commercial-dumbbell",
    claim:
      "Commercial dumbbell sets run in small fixed increments - the industry standard is 5 lb (about 2.3 kg) - but the lightest pair and the step both depend on the gym's set, so the app does not name a pair as a beginner's weight.",
  },
  machine_stack: {
    id: "machine_stack",
    label: "VPRAVA",
    title: "Weight Stack Increments by Brand - 110 Machines",
    publisher: "VPRAVA",
    year: 2026,
    url: "https://vprava.me/guides/weight-stack-increments",
    claim:
      "Published weight-stack plate weights range from 5 to 25 lb (about 2.3 to 11 kg) across 110 machines and many machines add a smaller add-on weight, so one machine's number is not another machine's, and a machine number is not comparable to a bar or a dumbbell.",
  },
}

/** The one-line citation the card prints under a starting-load sentence. */
export function sourceLabels(ids: readonly StartingSourceId[]): string {
  const seen: string[] = []
  for (const id of ids) {
    const label = STARTING_SOURCES[id]?.label
    if (label && !seen.includes(label)) seen.push(label)
  }
  return seen.join(" · ")
}

export function sourceUrl(id: StartingSourceId): string | undefined {
  return STARTING_SOURCES[id]?.url
}
