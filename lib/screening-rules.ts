export type MatchState = "符合" | "不符合" | "未知"
export type IndicatorState = "降低" | "正常" | "未知"
export type ComparisonOperator = "lt" | "lte"
export type TreatmentInput = "limited" | "improved" | "incomplete" | "unused" | "unselected"
export type DurationRoute = "matched" | "unmatched_or_unknown" | "not_applicable"
export type McvRoute = "matched" | "unmatched" | "not_applicable"
export type AncPltRoute = "any" | "at_least_one_low" | "both_normal"

export type ScenarioDefinition = {
  id: number
  source: string
  name: string
  route: {
    hgb: Exclude<IndicatorState, "未知">
    ancPlt: AncPltRoute
    duration: DurationRoute
    mcv: McvRoute
    treatment: MatchState[] | null
  }
}

export type ScreeningStates = {
  hgb: IndicatorState
  anc: IndicatorState
  plt: IndicatorState
  duration: MatchState
  mcv: MatchState
  treatment: MatchState
}

export type ScenarioRouteResult =
  | { kind: "matched"; scenarioId: number }
  | { kind: "blocked"; reason: string }
  | { kind: "invalid"; reason: string }

export const DEFAULT_SCREENING_VALUES = {
  maleHgb: 130,
  femaleHgb: 120,
  anc: 1.8,
  plt: 150,
  durationMonths: 4,
  mcv: 80,
  treatmentWeeks: 6,
} as const

export const TREATMENT_OPTIONS: ReadonlyArray<{ value: Exclude<TreatmentInput, "unselected">; label: string }> = [
  { value: "limited", label: "改善有限" },
  { value: "improved", label: "贫血改善" },
  { value: "incomplete", label: "未足疗程使用" },
  { value: "unused", label: "未使用" },
]

const TREATMENT_STATES: Record<TreatmentInput, MatchState> = {
  limited: "符合",
  improved: "不符合",
  incomplete: "未知",
  unused: "未知",
  unselected: "未知",
}

export const SCENARIOS: readonly ScenarioDefinition[] = [
  { id: 1, source: "①", name: "长期贫血 · MCV符合 · 治疗符合", route: { hgb: "降低", ancPlt: "any", duration: "matched", mcv: "matched", treatment: ["符合"] } },
  { id: 2, source: "②", name: "长期贫血 · MCV符合 · 治疗不符合/未知", route: { hgb: "降低", ancPlt: "any", duration: "matched", mcv: "matched", treatment: ["不符合", "未知"] } },
  { id: 3, source: "③/④", name: "长期贫血 · MCV不符合 · 治疗未知", route: { hgb: "降低", ancPlt: "any", duration: "matched", mcv: "unmatched", treatment: ["未知"] } },
  { id: 4, source: "⑤", name: "长期贫血 · MCV不符合 · 治疗符合", route: { hgb: "降低", ancPlt: "any", duration: "matched", mcv: "unmatched", treatment: ["符合"] } },
  { id: 5, source: "⑥", name: "长期贫血 · MCV不符合 · 治疗不符合", route: { hgb: "降低", ancPlt: "any", duration: "matched", mcv: "unmatched", treatment: ["不符合"] } },
  { id: 6, source: "⑦", name: "非长期贫血 · MCV符合 · 治疗符合", route: { hgb: "降低", ancPlt: "any", duration: "unmatched_or_unknown", mcv: "matched", treatment: ["符合"] } },
  { id: 7, source: "⑧", name: "非长期贫血 · MCV符合 · 治疗不符合/未知", route: { hgb: "降低", ancPlt: "any", duration: "unmatched_or_unknown", mcv: "matched", treatment: ["不符合", "未知"] } },
  { id: 8, source: "⑨", name: "非长期贫血 · MCV不符合 · 治疗符合", route: { hgb: "降低", ancPlt: "any", duration: "unmatched_or_unknown", mcv: "unmatched", treatment: ["符合"] } },
  { id: 9, source: "⑩", name: "非长期贫血 · MCV不符合 · 治疗不符合/未知", route: { hgb: "降低", ancPlt: "any", duration: "unmatched_or_unknown", mcv: "unmatched", treatment: ["不符合", "未知"] } },
  { id: 10, source: "⑪", name: "持续性非贫血血细胞减少", route: { hgb: "正常", ancPlt: "at_least_one_low", duration: "matched", mcv: "not_applicable", treatment: null } },
  { id: 11, source: "⑫", name: "非长期非贫血血细胞减少", route: { hgb: "正常", ancPlt: "at_least_one_low", duration: "unmatched_or_unknown", mcv: "not_applicable", treatment: null } },
  { id: 12, source: "⑬", name: "未发现血细胞减少", route: { hgb: "正常", ancPlt: "both_normal", duration: "not_applicable", mcv: "not_applicable", treatment: null } },
]

const ANC_PLT_LABELS: Record<AncPltRoute, string> = {
  any: "ANC/PLT任意",
  at_least_one_low: "ANC或PLT至少一项降低",
  both_normal: "ANC正常、PLT正常",
}

const DURATION_LABELS: Record<DurationRoute, string> = {
  matched: "持续时间符合",
  unmatched_or_unknown: "持续时间不符合/未知",
  not_applicable: "持续时间不参与",
}

const MCV_LABELS: Record<McvRoute, string> = {
  matched: "MCV符合",
  unmatched: "MCV不符合",
  not_applicable: "MCV不参与",
}

export function scenarioConditionLabels(scenario: ScenarioDefinition) {
  const labels = [
    `HGB${scenario.route.hgb}`,
    ANC_PLT_LABELS[scenario.route.ancPlt],
    DURATION_LABELS[scenario.route.duration],
    MCV_LABELS[scenario.route.mcv],
  ]
  if (scenario.route.treatment) labels.push(`治疗${scenario.route.treatment.join("/")}`)
  else labels.push("治疗不参与")
  return labels
}

export function mapTreatmentState(input: TreatmentInput | null): MatchState {
  return TREATMENT_STATES[input ?? "unselected"]
}

export function compareLower(value: number, threshold: number, operator: ComparisonOperator): IndicatorState {
  return operator === "lt" ? (value < threshold ? "降低" : "正常") : (value <= threshold ? "降低" : "正常")
}

function matchesScenario(scenario: ScenarioDefinition, states: ScreeningStates) {
  if (scenario.route.hgb !== states.hgb) return false

  if (scenario.route.ancPlt === "at_least_one_low" && states.anc !== "降低" && states.plt !== "降低") return false
  if (scenario.route.ancPlt === "both_normal" && (states.anc !== "正常" || states.plt !== "正常")) return false

  if (scenario.route.duration === "matched" && states.duration !== "符合") return false
  if (scenario.route.duration === "unmatched_or_unknown" && states.duration === "符合") return false

  if (scenario.route.mcv === "matched" && states.mcv !== "符合") return false
  if (scenario.route.mcv === "unmatched" && states.mcv !== "不符合") return false

  return scenario.route.treatment === null || scenario.route.treatment.includes(states.treatment)
}

export function routeScenario(states: ScreeningStates): ScenarioRouteResult {
  if ([states.hgb, states.anc, states.plt].includes("未知")) {
    return { kind: "blocked", reason: "HGB、ANC或PLT无法确认" }
  }
  if (states.hgb === "降低" && states.mcv === "未知") {
    return { kind: "blocked", reason: "HGB降低时MCV无法确认" }
  }

  const matches = SCENARIOS.filter((scenario) => matchesScenario(scenario, states))
  if (matches.length === 1) return { kind: "matched", scenarioId: matches[0].id }
  if (matches.length === 0) return { kind: "invalid", reason: "当前状态未命中结果场景" }
  return { kind: "invalid", reason: "当前状态同时命中多个结果场景" }
}
