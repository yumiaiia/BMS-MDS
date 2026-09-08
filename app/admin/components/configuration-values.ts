import type { MatchState } from "@/lib/screening-rules"
import type { AssessmentConfig, IndicatorId } from "./configuration-wizard"

const operatorSymbol = (operator: "lt" | "lte") => operator === "lt" ? "＜" : "≤"

export function indicatorReferenceCondition(id: IndicatorId, assessment: AssessmentConfig, state?: MatchState | "降低" | "正常") {
  const prefix = state ? `${state} · ` : ""
  if (id === "hgb") return `${prefix}男性${operatorSymbol(assessment.hgbOperator)}${assessment.maleHgb}g/L；女性${operatorSymbol(assessment.hgbOperator)}${assessment.femaleHgb}g/L`
  if (id === "anc") return `${prefix}${operatorSymbol(assessment.ancOperator)}${assessment.anc}×10⁹/L`
  if (id === "plt") return `${prefix}${operatorSymbol(assessment.pltOperator)}${assessment.plt}×10⁹/L`
  if (id === "duration") return `${prefix}持续≥${assessment.duration}个月`
  if (id === "mcv") return `${prefix}${assessment.mcvMode === "fixed" ? `MCV≥${assessment.mcv}fL` : "MCV≥报告参考下限"}`
  return `${prefix}经${assessment.treatmentWeeks}周治疗后贫血未改善`
}
