"use client"

import { ChevronLeft, MoreHorizontal } from "lucide-react"
import { ResultDisplay, type ResultDisplayRegion, type ResultDisplayRow, type ResultDisplayTarget } from "@/app/components/result-display"
import { renderResultTemplate, type ResultTemplateVariables } from "@/lib/result-content"
import { SCENARIOS, type MatchState } from "@/lib/screening-rules"
import styles from "../admin.module.css"
import { indicatorReferenceCondition } from "./configuration-values"
import type { Guide } from "./guide-picker"
import type { IndicatorId, PageConfiguration } from "./configuration-wizard"

type ConfigurationPreviewProps = {
  id: string
  configuration: PageConfiguration
  guides: Guide[]
  scenarioId: number
  activeRegion: ResultDisplayRegion
  onActivate: (target: ResultDisplayTarget, region: ResultDisplayRegion) => void
}

const tone = (state: MatchState | "降低" | "正常"): ResultDisplayRow["tone"] => state === "符合" || state === "降低" ? "matched" : state === "未知" ? "unknown" : "unmatched"

function treatmentPreview(scenarioId: number) {
  if ([1, 4, 6, 8].includes(scenarioId)) return { value: "改善有限", state: "符合" as MatchState }
  if ([2, 5, 7, 9].includes(scenarioId)) return { value: "贫血改善", state: "不符合" as MatchState }
  if (scenarioId === 3) return { value: "未使用", state: "未知" as MatchState }
  return { value: "不参与本场景判断", state: "未知" as MatchState }
}

export function buildScenarioPreview(configuration: PageConfiguration, scenarioId: number) {
  const { assessment } = configuration
  const scenario = SCENARIOS.find((item) => item.id === scenarioId) ?? SCENARIOS[0]
  const hgbThreshold = Number(assessment.femaleHgb) || 120
  const ancThreshold = Number(assessment.anc) || 1.8
  const pltThreshold = Number(assessment.plt) || 150
  const mcvThreshold = Number(assessment.mcv) || 80
  const ancState: MatchState | "降低" | "正常" = scenario.route.ancPlt === "at_least_one_low" ? "降低" : "正常"
  const durationState: MatchState = scenario.route.duration === "matched" ? "符合" : scenario.route.duration === "unmatched_or_unknown" ? "不符合" : "未知"
  const mcvState: MatchState = scenario.route.mcv === "matched" ? "符合" : scenario.route.mcv === "unmatched" ? "不符合" : "未知"
  const treatment = treatmentPreview(scenario.id)
  const values: Record<IndicatorId, { value: string; state: MatchState | "降低" | "正常" }> = {
    hgb: { value: `${scenario.route.hgb === "降低" ? Math.max(1, hgbThreshold - 12) : hgbThreshold + 8} g/L`, state: scenario.route.hgb },
    anc: { value: `${scenario.route.ancPlt === "at_least_one_low" ? Math.max(.1, ancThreshold - .6).toFixed(1) : (ancThreshold + .7).toFixed(1)}×10⁹/L`, state: ancState },
    plt: { value: `${pltThreshold + 30}×10⁹/L`, state: "正常" },
    duration: { value: scenario.route.duration === "matched" ? `${assessment.duration}个月以上` : "不足阈值", state: durationState },
    mcv: { value: `${scenario.route.mcv === "unmatched" ? Math.max(1, mcvThreshold - 5) : mcvThreshold + 5} fL`, state: mcvState },
    treatment,
  }
  const variables: ResultTemplateVariables = {
    durationThreshold: assessment.duration,
    hgbValue: values.hgb.value,
    ancValue: values.anc.value,
    pltValue: values.plt.value,
    mcvValue: values.mcv.value.replace(" fL", ""),
    mcvThresholdSource: assessment.mcvMode === "fixed" ? `固定阈值 ${assessment.mcv} fL` : `报告参考下限，缺失时使用 ${assessment.mcv} fL`,
    treatmentWeeks: assessment.treatmentWeeks,
    treatmentStatus: treatment.value,
    abnormalIndicators: scenario.route.ancPlt === "at_least_one_low" ? "ANC" : scenario.route.hgb === "降低" ? "HGB" : "无",
  }
  return { scenario, values, variables }
}

export function ConfigurationPreview({ id, configuration, guides, scenarioId, activeRegion, onActivate }: ConfigurationPreviewProps) {
  const { assessment, basic, indicators } = configuration
  const { scenario, values, variables } = buildScenarioPreview(configuration, scenarioId)
  const current = configuration.combinations.find((item) => item.id === scenario.id) ?? configuration.combinations[0]
  const rows: ResultDisplayRow[] = indicators.flatMap((indicator) => {
    if (indicator.id === "duration" && scenario.route.duration === "not_applicable") return []
    if (indicator.id === "mcv" && scenario.route.mcv === "not_applicable") return []
    if (indicator.id === "treatment" && scenario.route.treatment === null) return []
    const item = values[indicator.id]
    return [{
      id: indicator.id,
      label: indicator.name,
      result: item.value,
      reference: indicatorReferenceCondition(indicator.id, assessment, item.state),
      tone: tone(item.state),
    }]
  })
  const guideById = new Map(guides.map((guide) => [guide.id, guide]))
  const references = basic.referenceIds.map((guideId) => guideById.get(guideId)).filter((guide): guide is Guide => Boolean(guide)).map((guide) => guide.citation || `${guide.title}（${guide.year}）`)

  return <div id={id} className={styles.previewDevice}>
    <div className={styles.previewDeviceStatus}><span>9:41</span><i/><span>5G</span></div>
    <div className={styles.previewDeviceNav}><ChevronLeft size={17}/><button type="button" onClick={() => onActivate("page-title", "basic")}>{basic.pageTitle}</button><MoreHorizontal size={18}/></div>
    <div className={styles.previewDeviceBody}>
      <ResultDisplay
        description={basic.description}
        indicatorTitle={basic.indicatorTitle}
        columnLabels={basic.columnLabels}
        tableNote={basic.tableNote}
        rows={rows}
        evidenceTitle={basic.evidenceTitle}
        evidence={current.evidence.map((item) => ({ ...item, text: renderResultTemplate(item.text, variables) }))}
        summary={renderResultTemplate(current.summary, variables)}
        references={references}
        disclaimer={basic.disclaimer}
        showPath={current.showPath}
        onActivate={onActivate}
        activeRegion={activeRegion}
        previewMode
      />
    </div>
  </div>
}
