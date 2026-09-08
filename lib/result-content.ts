import type { DurationInput, MatchState, ScenarioDefinition, TreatmentInput } from "./screening-rules"
import { SCENARIOS, TREATMENT_OPTIONS, scenarioConditionLabels } from "./screening-rules"

export type ResultEvidence = {
  label: string
  state: MatchState
  text: string
}

export type ResultCombination = {
  id: number
  source: string
  name: string
  conditions: string[]
  evidence: ResultEvidence[]
  summary: string
  showPath: boolean
}

const durationMatched: ResultEvidence = {
  label: "血细胞减少持续时间",
  state: "符合",
  text: "患者血细胞减少已持续{duration_threshold}个月以上\n符合指南中“持续≥{duration_threshold}个月一系或多系血细胞减少”的诊断条件",
}

const durationUnmatched: ResultEvidence = {
  label: "血细胞减少持续时间",
  state: "不符合",
  text: "患者血细胞减少未达到{duration_threshold}个月以上\n不符合指南中“持续≥{duration_threshold}个月一系或多系血细胞减少”的诊断条件",
}

const durationUnknown: ResultEvidence = {
  label: "血细胞减少持续时间",
  state: "未知",
  text: "患者血细胞减少持续时间尚不确定\n暂无法判断是否满足“持续≥{duration_threshold}个月一系或多系血细胞减少”的诊断条件",
}

const mcvMatched: ResultEvidence = {
  label: "平均红细胞体积（MCV）",
  state: "符合",
  text: "患者平均红细胞体积（MCV）为{mcv_value}fL，不低于正常下限\n已初步排除小细胞性贫血",
}

const mcvUnmatched: ResultEvidence = {
  label: "平均红细胞体积（MCV）",
  state: "不符合",
  text: "患者平均红细胞体积（MCV）为{mcv_value}fL，低于正常下限\n可能为小细胞性贫血",
}

const treatmentMatched: ResultEvidence = {
  label: "B12 / 叶酸 / 铁剂治疗",
  state: "符合",
  text: "患者经过{treatment_weeks}周维生素B12 / 叶酸 / 铁剂治疗后贫血未改善\n提示非此类原因所致",
}

const treatmentUnmatched: ResultEvidence = {
  label: "B12 / 叶酸 / 铁剂治疗",
  state: "不符合",
  text: "患者经过{treatment_weeks}周维生素B12 / 叶酸 / 铁剂治疗后贫血改善\n提示可能由此类原因所致",
}

export const UNKNOWN_TREATMENT_EVIDENCE = {
  incomplete: {
    label: "B12 / 叶酸 / 铁剂治疗",
    state: "未知",
    text: "患者尚未达到{treatment_weeks}周维生素B12 / 叶酸 / 铁剂治疗疗程\n暂无法评价足疗程后的治疗反应",
  },
  unused: {
    label: "B12 / 叶酸 / 铁剂治疗",
    state: "未知",
    text: "患者未使用维生素B12 / 叶酸 / 铁剂治疗\n暂无法评价治疗反应",
  },
  unselected: {
    label: "B12 / 叶酸 / 铁剂治疗",
    state: "未知",
    text: "本次筛查未填写维生素B12 / 叶酸 / 铁剂治疗情况\n暂无法评价治疗反应",
  },
} satisfies Record<string, ResultEvidence>

const cytopeniaMatched: ResultEvidence = {
  label: "血细胞减少情况",
  state: "符合",
  text: "{abnormal_indicators}判定为降低\n存在一系或多系血细胞减少",
}

const hgbNormal: ResultEvidence = {
  label: "血红蛋白（HGB）",
  state: "不符合",
  text: "HGB为{hgb_value}，未低于检验参考性别阈值\n未达到贫血判定阈值",
}

const noCytopenia: ResultEvidence = {
  label: "血细胞减少情况",
  state: "不符合",
  text: "HGB、ANC、PLT均未判定为降低\n患者未发现血细胞减少",
}

const summaries = {
  high: "经评估，患者4项关键指标均符合MDS诊断标准，需进行其他血液学相关检查以帮助诊断。",
  highImproved: "经评估，患者3项关键指标符合MDS主要诊断标准，尽管经过{treatment_weeks}周维生素B12 / 叶酸 / 铁剂治疗后贫血改善，但仍需要进行其他血液学相关检查以帮助诊断。",
  highTreatmentUnknown: "经评估，患者血细胞减少持续达到配置阈值且MCV符合参考条件，但治疗反应暂无法评价，仍需进行其他血液学相关检查以帮助诊断。",
  longMicrocytic: "经评估，患者虽血细胞减少持续{duration_threshold}个月以上，但不排除为小细胞性贫血，不满足MDS的2个主要诊断条件。",
  shortNormocytic: "经评估，患者血细胞减少未达到{duration_threshold}个月以上，尽管排除了小细胞性贫血，但不满足MDS的2个主要诊断条件。",
  unknownNormocytic: "经评估，患者血细胞减少持续时间尚不确定，尽管排除了小细胞性贫血，但暂不能确认满足MDS的持续性诊断条件。",
  shortMicrocytic: "经评估，患者血细胞减少未达到{duration_threshold}个月以上，且不排除为小细胞性贫血，因此不满足MDS的2个主要诊断条件。",
  unknownMicrocytic: "经评估，患者血细胞减少持续时间尚不确定，且不排除为小细胞性贫血，因此暂不能确认满足MDS的持续性诊断条件。",
  persistentNonAnemic: "经评估，患者血细胞减少达到{duration_threshold}个月以上，但暂未排除其他可导致血细胞减少或发育异常的造血及非造血系统疾病，因此不满足MDS的2个主要诊断条件。",
  shortNonAnemic: "经评估，患者虽存在血细胞减少但未达到{duration_threshold}个月以上，因此不满足MDS的主要诊断条件。",
  unknownNonAnemic: "经评估，患者虽存在血细胞减少，但持续时间尚不确定，因此暂不能确认满足MDS的持续性诊断条件。",
  none: "经评估，患者未发现血细胞减少，因此不满足MDS的主要诊断条件。",
}

const presentationByScenario: Record<number, Pick<ResultCombination, "evidence" | "summary" | "showPath">> = {
  1: { evidence: [durationMatched, mcvMatched, treatmentMatched], summary: summaries.high, showPath: true },
  2: { evidence: [durationMatched, mcvMatched, treatmentUnmatched], summary: summaries.highImproved, showPath: true },
  3: { evidence: [durationMatched, mcvUnmatched, UNKNOWN_TREATMENT_EVIDENCE.unused], summary: summaries.longMicrocytic, showPath: true },
  4: { evidence: [durationMatched, mcvUnmatched, treatmentMatched], summary: summaries.longMicrocytic, showPath: true },
  5: { evidence: [durationMatched, mcvUnmatched, treatmentUnmatched], summary: summaries.longMicrocytic, showPath: true },
  6: { evidence: [durationUnmatched, mcvMatched, treatmentMatched], summary: summaries.shortNormocytic, showPath: false },
  7: { evidence: [durationUnmatched, mcvMatched, treatmentUnmatched], summary: summaries.shortNormocytic, showPath: false },
  8: { evidence: [durationUnmatched, mcvUnmatched, treatmentMatched], summary: summaries.shortMicrocytic, showPath: false },
  9: { evidence: [durationUnmatched, mcvUnmatched, treatmentUnmatched], summary: summaries.shortMicrocytic, showPath: false },
  10: { evidence: [durationMatched, cytopeniaMatched, hgbNormal], summary: summaries.persistentNonAnemic, showPath: true },
  11: { evidence: [durationUnmatched, cytopeniaMatched, hgbNormal], summary: summaries.shortNonAnemic, showPath: false },
  12: { evidence: [noCytopenia], summary: summaries.none, showPath: false },
}

export const INITIAL_RESULT_COMBINATIONS: ResultCombination[] = SCENARIOS.map((scenario: ScenarioDefinition) => ({
  id: scenario.id,
  source: scenario.source,
  name: scenario.name,
  conditions: scenarioConditionLabels(scenario),
  ...presentationByScenario[scenario.id],
}))

export function durationUnknownPresentation(scenarioId: number) {
  const base = presentationByScenario[scenarioId]
  const summary = [6, 7].includes(scenarioId)
    ? summaries.unknownNormocytic
    : [8, 9].includes(scenarioId)
      ? summaries.unknownMicrocytic
      : scenarioId === 11
        ? summaries.unknownNonAnemic
        : base.summary
  return {
    ...base,
    evidence: base.evidence.map((item) => item.label === durationUnmatched.label ? durationUnknown : item),
    summary,
  }
}

export function treatmentInputLabel(input: TreatmentInput) {
  if (input === "unselected") return "未选择"
  return TREATMENT_OPTIONS.find((option) => option.value === input)?.label ?? "未选择"
}

export function resolveResultPresentation(scenarioId: number, durationInput: DurationInput, treatmentInput: TreatmentInput): ResultCombination {
  const definition = SCENARIOS.find((scenario) => scenario.id === scenarioId)
  const base = durationInput === "unknown" ? durationUnknownPresentation(scenarioId) : presentationByScenario[scenarioId]
  if (!definition || !base) throw new Error(`Unknown result scenario: ${scenarioId}`)

  let summary = base.summary
  let evidence = base.evidence.map((item) => ({ ...item }))
  if (["incomplete", "unused", "unselected"].includes(treatmentInput) && definition.route.treatment?.includes("未知")) {
    const unknownEvidence = UNKNOWN_TREATMENT_EVIDENCE[treatmentInput as keyof typeof UNKNOWN_TREATMENT_EVIDENCE]
    evidence = evidence.map((item) => item.label === treatmentMatched.label ? { ...unknownEvidence } : item)
    if (scenarioId === 2) summary = summaries.highTreatmentUnknown
  }

  return {
    id: definition.id,
    source: definition.source,
    name: definition.name,
    conditions: scenarioConditionLabels(definition),
    evidence,
    summary,
    showPath: base.showPath,
  }
}

export type ResultTemplateVariables = {
  durationThreshold: string
  hgbValue: string
  ancValue: string
  pltValue: string
  mcvValue: string
  mcvThresholdSource: string
  treatmentWeeks: string
  treatmentStatus: string
  abnormalIndicators: string
}

export function renderResultTemplate(text: string, variables: ResultTemplateVariables) {
  return text
    .replaceAll("{duration_threshold}", variables.durationThreshold)
    .replaceAll("{hgb_value}", variables.hgbValue)
    .replaceAll("{anc_value}", variables.ancValue)
    .replaceAll("{plt_value}", variables.pltValue)
    .replaceAll("{mcv_value}", variables.mcvValue)
    .replaceAll("{mcv_threshold_source}", variables.mcvThresholdSource)
    .replaceAll("{treatment_weeks}", variables.treatmentWeeks)
    .replaceAll("{treatment_status}", variables.treatmentStatus)
    .replaceAll("{abnormal_indicators}", variables.abnormalIndicators)
}

export const USER_RESULT_REFERENCES = ["中华医学会血液学分会. 骨髓增生异常肿瘤诊断与治疗中国指南（2026年版）"]
export const USER_RESULT_DISCLAIMER = "本工具仅用于报告指标与指南参考区间/条件的对比展示，不提供诊断建议。结果仅供医学专业人员参考，请结合临床实际情况综合判断。"
