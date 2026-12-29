import { DEFAULT_PROFILE, buildWeekPlan } from "./lib/taz/data"
const week = buildWeekPlan(DEFAULT_PROFILE)
week.forEach((d, i) => console.log(i, d.rest ? "REST" : d.exerciseIds.join(", ")))
