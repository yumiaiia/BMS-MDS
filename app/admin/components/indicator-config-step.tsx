"use client"

import { ChevronRight, Save } from "lucide-react"
import { useEffect, useState } from "react"
import type { ComparisonOperator } from "@/lib/screening-rules"
import styles from "../admin.module.css"
import { indicatorReferenceCondition } from "./configuration-values"
import type { AssessmentConfig, FocusRequest, IndicatorDisplayConfig, IndicatorId, PageConfiguration } from "./configuration-wizard"

type IndicatorConfigStepProps = {
  configuration: PageConfiguration
  setConfiguration: React.Dispatch<React.SetStateAction<PageConfiguration>>
  notify: (message: string) => void
  focusRequest: FocusRequest | null
  onFocus: () => void
}

type ThresholdInputProps = {
  label: string
  value: string
  unit: string
  min?: string
  step: string
  onChange: (value: string) => void
}

function ThresholdInput({ label, value, unit, min = "0", step, onChange }: ThresholdInputProps) {
  return <label className={styles.thresholdField}>{label}<div className={styles.inputUnit}><input type="number" min={min} step={step} value={value} onChange={(event) => onChange(event.target.value)}/><span>{unit}</span></div></label>
}

function OperatorSelect({ value, onChange, label }: { value: ComparisonOperator; onChange: (value: ComparisonOperator) => void; label: string }) {
  return <label className={styles.thresholdField}>{label}<select value={value} onChange={(event) => onChange(event.target.value as ComparisonOperator)}><option value="lt">小于</option><option value="lte">小于等于</option></select></label>
}

export function IndicatorConfigStep({ configuration, setConfiguration, notify, focusRequest, onFocus }: IndicatorConfigStepProps) {
  const [expanded, setExpanded] = useState<IndicatorId>("hgb")
  const { assessment, indicators } = configuration

  useEffect(() => {
    const target = focusRequest?.target
    if (target?.startsWith("indicator-") && target !== "indicator-title") setExpanded(target.replace("indicator-", "") as IndicatorId)
  }, [focusRequest])

  const updateIndicator = (id: IndicatorId, patch: Partial<IndicatorDisplayConfig>) => setConfiguration((current) => ({ ...current, indicators: current.indicators.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  const updateAssessment = (patch: Partial<AssessmentConfig>) => setConfiguration((current) => ({ ...current, assessment: { ...current.assessment, ...patch } }))
  const save = () => {
    const values = [assessment.maleHgb, assessment.femaleHgb, assessment.anc, assessment.plt, assessment.duration, assessment.mcv, assessment.treatmentWeeks]
    if (values.some((value) => value.trim() === "" || Number(value) <= 0)) { notify("请填写有效且大于0的配置值"); return }
    if (!Number.isInteger(Number(assessment.duration)) || !Number.isInteger(Number(assessment.treatmentWeeks))) { notify("持续月数和治疗周数必须为整数"); return }
    const decimalPlaces = (value: string) => (value.split(".")[1] ?? "").length
    if (decimalPlaces(assessment.maleHgb) > 1 || decimalPlaces(assessment.femaleHgb) > 1 || decimalPlaces(assessment.plt) > 1 || decimalPlaces(assessment.mcv) > 1 || decimalPlaces(assessment.anc) > 2) { notify("请按各指标允许的小数位填写阈值"); return }
    notify("指标与条件配置已保存并生效")
  }

  const ruleFields = (indicator: IndicatorDisplayConfig) => {
    if (indicator.id === "hgb") return <div className={styles.thresholdGrid}><ThresholdInput label="男性阈值" value={assessment.maleHgb} unit="g/L" step="0.1" onChange={(maleHgb) => updateAssessment({ maleHgb })}/><ThresholdInput label="女性阈值" value={assessment.femaleHgb} unit="g/L" step="0.1" onChange={(femaleHgb) => updateAssessment({ femaleHgb })}/><OperatorSelect label="比较方式" value={assessment.hgbOperator} onChange={(hgbOperator) => updateAssessment({ hgbOperator })}/></div>
    if (indicator.id === "anc") return <div className={styles.thresholdGrid}><ThresholdInput label="ANC 阈值" value={assessment.anc} unit="×10⁹/L" step="0.1" onChange={(anc) => updateAssessment({ anc })}/><OperatorSelect label="比较方式" value={assessment.ancOperator} onChange={(ancOperator) => updateAssessment({ ancOperator })}/></div>
    if (indicator.id === "plt") return <div className={styles.thresholdGrid}><ThresholdInput label="PLT 阈值" value={assessment.plt} unit="×10⁹/L" step="1" onChange={(plt) => updateAssessment({ plt })}/><OperatorSelect label="比较方式" value={assessment.pltOperator} onChange={(pltOperator) => updateAssessment({ pltOperator })}/></div>
    if (indicator.id === "duration") return <><div className={styles.thresholdGrid}><ThresholdInput label="持续性判断阈值" value={assessment.duration} unit="个月" min="1" step="1" onChange={(duration) => updateAssessment({ duration })}/></div><div className={styles.fixedMapping}><span>≥{assessment.duration}个月<strong>符合</strong></span><span>＜{assessment.duration}个月<strong>不符合</strong></span><span>不确定<strong>未知</strong></span></div></>
    if (indicator.id === "mcv") return <><div className={styles.choiceCards}><button type="button" aria-pressed={assessment.mcvMode === "fixed"} className={assessment.mcvMode === "fixed" ? styles.choiceActive : ""} onClick={() => updateAssessment({ mcvMode: "fixed" })}><i/><span><strong>固定阈值</strong><small>所有报告采用同一标准</small></span></button><button type="button" aria-pressed={assessment.mcvMode === "report"} className={assessment.mcvMode === "report" ? styles.choiceActive : ""} onClick={() => updateAssessment({ mcvMode: "report" })}><i/><span><strong>报告参考下限</strong><small>缺失时使用兜底值</small></span></button></div><div className={styles.thresholdGrid}><ThresholdInput label={assessment.mcvMode === "fixed" ? "固定阈值" : "缺失兜底值"} value={assessment.mcv} unit="fL" step="0.1" onChange={(mcv) => updateAssessment({ mcv })}/></div></>
    return <><div className={styles.thresholdGrid}><ThresholdInput label="疗程" value={assessment.treatmentWeeks} unit="周" min="1" step="1" onChange={(treatmentWeeks) => updateAssessment({ treatmentWeeks })}/></div><div className={styles.fixedMapping}><span>改善有限<strong>符合</strong></span><span>贫血改善<strong>不符合</strong></span><span>未足疗程、未使用或未选择<strong>未知</strong></span></div></>
  }

  return <div className={styles.stepEditor} onFocusCapture={onFocus}>
    <header className={styles.stepHeader}><div><span>步骤 2 / 3</span><h2>指标表格配置</h2><p>指标与顺序固定；模拟值只用于预览，不会写入配置。</p></div><button type="button" className={styles.secondaryButton} onClick={save}><Save size={15}/>保存配置</button></header>
    <div className={styles.indicatorAccordion}>{indicators.map((indicator) => {
      const isExpanded = expanded === indicator.id
      return <article key={indicator.id} className={isExpanded ? styles.indicatorExpanded : ""}>
        <button type="button" className={styles.indicatorAccordionTrigger} aria-expanded={isExpanded} aria-controls={`indicator-${indicator.id}-panel`} onClick={() => setExpanded(indicator.id)}><b>{indicator.code}</b><span><strong>{indicator.name}</strong><small>报告读取 · 参考条件随医学规则更新</small></span><ChevronRight size={17}/></button>
        {isExpanded ? <div id={`indicator-${indicator.id}-panel`} className={styles.indicatorFields}>
          <div className={styles.fieldGrid}>
            <label className={styles.fieldWide}>指标名称<input id={`indicator-${indicator.id}-name`} maxLength={40} value={indicator.name} onChange={(event) => updateIndicator(indicator.id, { name: event.target.value })}/></label>
          </div>
          <div className={styles.readonlyConfigGrid}>
            <div><span>报告结果</span><strong>报告读取</strong></div>
            <div><span>指南参考条件</span><strong>{indicatorReferenceCondition(indicator.id, assessment)}</strong></div>
          </div>
          <div className={styles.medicalRuleBlock}><span>医学规则</span>{ruleFields(indicator)}</div>
        </div> : null}
      </article>
    })}</div>
  </div>
}
