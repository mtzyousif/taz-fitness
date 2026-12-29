import { buildWeekPlan, DEFAULT_PROFILE, EXERCISES } from "@/lib/taz/data"

const week = buildWeekPlan(DEFAULT_PROFILE)
const name = (id) => EXERCISES.find((e) => e.id === id)?.name ?? "(unknown id)"

console.log(`DEFAULT_PROFILE: level=${DEFAULT_PROFILE.level} goal=${DEFAULT_PROFILE.goal} equipment=${DEFAULT_PROFILE.equipment}`)
let slots = 0
const ids = []
week.forEach((day, i) => {
  slots += day.exerciseIds.length
  console.log(`day ${i} rest=${day.rest} slots=${day.exerciseIds.length}`)
  for (const id of day.exerciseIds) {
    ids.push(id)
    console.log(`   ${id}   ${name(id)}`)
  }
})
const distinct = [...new Set(ids)]
console.log(`\ntotal slots: ${slots}, distinct exercises: ${distinct.length}`)
console.log(`distinct ids: ${distinct.join(", ")}`)
