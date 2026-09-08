export type MatchState = "符合" | "不符合" | "未知"
export type IndicatorState = "降低" | "正常" | "未知"
export type ComparisonOperator = "lt" | "lte"
export type ReferenceSex = "male" | "female"
export type DurationInput = "matched" | "unmatched" | "unknown"
export type HgbUnit = "g/L" | "g/dL"
export type TreatmentInput = "limited" | "improved" | "incomplete" | "unused" | "unselected"
export type DurationRoute = "matched" | "unmatched_or_unknown" | "not_applicable"
export type McvRoute = "matched" | "unmatched" | "not_applicable"
export type AncPltRoute = "any" | "at_least_one_low" | "both_normal"

export type ScreeningInput = {
  referenceSex: ReferenceSex | ""
  hgbValue: string
  hgbUnit: HgbUnit
  ancValue: string
  pltValue: string
  durationInput: DurationInput | ""
  mcvValue: string
  treatmentInput: TreatmentInput
  mcvReferenceLower: string
}

export type ScreeningField = "referenceSex" | "hgbValue" | "ancValue" | "pltValue" | "durationInput" | "mcvValue" | "mcvReferenceLower"
export type ScreeningFieldErrors = Partial<Record<ScreeningField, string>>

export type ScreeningEvaluation = {
  input: ScreeningInput
  standardValues: { hgb: number; anc: number; plt: number; mcv: number | null }
  states: ScreeningStates
  scenarioId: number
  mcvThreshold: number
  mcvThresholdSource: "报告参考下限" | "默认参考下限"
  abnormalIndicators: string[]
}

export type ScreeningEvaluationResult =
  | { kind: "ready"; evaluation: ScreeningEvaluation }
  | { kind: "blocked"; errors: ScreeningFieldErrors; firstField: ScreeningField }
  | { kind: "invalid"; reason: string }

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

export function mapDurationState(input: DurationInput): MatchState {
  if (input === "matched") return "符合"
  if (input === "unmatched") return "不符合"
  return "未知"
}

export function normalizeHgb(value: number, unit: HgbUnit) {
  return unit === "g/dL" ? value * 10 : value
}

export function compareLower(value: number, threshold: number, operator: ComparisonOperator): IndicatorState {
  return operator === "lt" ? (value < threshold ? "降低" : "正常") : (value <= threshold ? "降低" : "正常")
}

function parseMeasurement(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function evaluateScreening(input: ScreeningInput): ScreeningEvaluationResult {
  const errors: ScreeningFieldErrors = {}
  const hgbRaw = parseMeasurement(input.hgbValue)
  const anc = parseMeasurement(input.ancValue)
  const plt = parseMeasurement(input.pltValue)
  const mcv = parseMeasurement(input.mcvValue)
  const mcvReferenceLower = parseMeasurement(input.mcvReferenceLower)

  if (!input.referenceSex) errors.referenceSex = "请选择检验参考性别"
  if (hgbRaw === null || hgbRaw <= 0) errors.hgbValue = "请填写大于0的HGB结果"
  if (anc === null || anc < 0) errors.ancValue = "请填写大于或等于0的ANC结果"
  if (plt === null || plt < 0) errors.pltValue = "请填写大于或等于0的PLT结果"
  if (!input.durationInput) errors.durationInput = "请选择血细胞减少持续时间"
  if (input.mcvValue.trim() && (mcv === null || mcv <= 0)) errors.mcvValue = "MCV必须为大于0的数值"
  if (input.mcvReferenceLower.trim() && (mcvReferenceLower === null || mcvReferenceLower <= 0)) {
    errors.mcvReferenceLower = "MCV参考下限必须为大于0的数值"
  }

  const order: ScreeningField[] = ["referenceSex", "hgbValue", "ancValue", "pltValue", "durationInput", "mcvValue", "mcvReferenceLower"]
  const initialError = order.find((field) => errors[field])
  if (initialError) return { kind: "blocked", errors, firstField: initialError }

  const hgb = normalizeHgb(hgbRaw as number, input.hgbUnit)
  const hgbThreshold = input.referenceSex === "male" ? DEFAULT_SCREENING_VALUES.maleHgb : DEFAULT_SCREENING_VALUES.femaleHgb
  const hgbState = compareLower(hgb, hgbThreshold, "lt")

  if (hgbState === "降低" && mcv === null) {
    return { kind: "blocked", errors: { mcvValue: "HGB降低时必须确认MCV结果" }, firstField: "mcvValue" }
  }

  const mcvThreshold = mcvReferenceLower ?? DEFAULT_SCREENING_VALUES.mcv
  const states: ScreeningStates = {
    hgb: hgbState,
    anc: compareLower(anc as number, DEFAULT_SCREENING_VALUES.anc, "lt"),
    plt: compareLower(plt as number, DEFAULT_SCREENING_VALUES.plt, "lt"),
    duration: mapDurationState(input.durationInput as DurationInput),
    mcv: mcv === null ? "未知" : mcv >= mcvThreshold ? "符合" : "不符合",
    treatment: mapTreatmentState(input.treatmentInput),
  }
  const route = routeScenario(states)
  if (route.kind !== "matched") {
    return { kind: "invalid", reason: route.reason }
  }

  const abnormalIndicators = (["HGB", "ANC", "PLT"] as const).filter((indicator) => {
    if (indicator === "HGB") return states.hgb === "降低"
    if (indicator === "ANC") return states.anc === "降低"
    return states.plt === "降低"
  })

  return {
    kind: "ready",
    evaluation: {
      input: { ...input },
      standardValues: { hgb, anc: anc as number, plt: plt as number, mcv },
      states,
      scenarioId: route.scenarioId,
      mcvThreshold,
      mcvThresholdSource: mcvReferenceLower === null ? "默认参考下限" : "报告参考下限",
      abnormalIndicators,
    },
  }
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
