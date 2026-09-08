"use client"

import { ChevronLeft, ChevronRight, Eye, FileText, ListChecks, MessageSquareText } from "lucide-react"
import { useRef, useState } from "react"
import { DEFAULT_SCREENING_VALUES, type ComparisonOperator } from "@/lib/screening-rules"
import { INITIAL_RESULT_COMBINATIONS, type ResultCombination } from "@/lib/result-content"
import type { ResultDisplayRegion, ResultDisplayTarget } from "@/app/components/result-display"
import styles from "../admin.module.css"
import { BasicConfigStep } from "./basic-config-step"
import { ConfigurationPreview } from "./configuration-preview"
import type { Guide } from "./guide-picker"
import { IndicatorConfigStep } from "./indicator-config-step"
import { ResultContentStep } from "./result-content-step"

export type ConfigStep = "basic" | "indicators" | "results"
export type FocusRequest = { target: ResultDisplayTarget; id: number }
export type IndicatorId = "hgb" | "anc" | "plt" | "duration" | "mcv" | "treatment"

export type AssessmentConfig = {
  maleHgb: string
  femaleHgb: string
  hgbOperator: ComparisonOperator
  anc: string
  ancOperator: ComparisonOperator
  plt: string
  pltOperator: ComparisonOperator
  duration: string
  mcv: string
  mcvMode: "fixed" | "report"
  treatmentWeeks: string
}

export type BasicPageConfig = {
  pageTitle: string
  description: string
  indicatorTitle: string
  columnLabels: { indicator: string; result: string; reference: string }
  tableNote: string
  evidenceTitle: string
  disclaimer: string
  referenceIds: number[]
}

export type IndicatorDisplayConfig = {
  id: IndicatorId
  code: string
  name: string
}

export type PageConfiguration = {
  basic: BasicPageConfig
  assessment: AssessmentConfig
  indicators: IndicatorDisplayConfig[]
  combinations: ResultCombination[]
}

export const createInitialPageConfiguration = (): PageConfiguration => ({
  basic: {
    pageTitle: "MDS指南指标对照结果",
    description: "本次报告数据及指南参考条件对照如下：",
    indicatorTitle: "主要指标对照",
    columnLabels: { indicator: "指标", result: "报告结果", reference: "指南参考条件" },
    tableNote: "*当前为原型演示，使用默认参考阈值；正式结果应使用筛查生成时的配置版本。",
    evidenceTitle: "根据指标对照",
    disclaimer: "本工具仅用于报告指标与指南参考区间/条件的对比展示，不提供诊断建议。结果仅供医学专业人员参考，请结合临床实际情况综合判断。",
    referenceIds: [1],
  },
  assessment: {
    maleHgb: String(DEFAULT_SCREENING_VALUES.maleHgb),
    femaleHgb: String(DEFAULT_SCREENING_VALUES.femaleHgb),
    hgbOperator: "lt",
    anc: String(DEFAULT_SCREENING_VALUES.anc),
    ancOperator: "lt",
    plt: String(DEFAULT_SCREENING_VALUES.plt),
    pltOperator: "lt",
    duration: String(DEFAULT_SCREENING_VALUES.durationMonths),
    mcv: String(DEFAULT_SCREENING_VALUES.mcv),
    mcvMode: "fixed",
    treatmentWeeks: String(DEFAULT_SCREENING_VALUES.treatmentWeeks),
  },
  indicators: [
    { id: "hgb", code: "HGB", name: "血红蛋白（HGB）" },
    { id: "anc", code: "ANC", name: "中性粒细胞绝对计数（ANC）" },
    { id: "plt", code: "PLT", name: "血小板计数（PLT）" },
    { id: "duration", code: "TIME", name: "血细胞减少持续时间" },
    { id: "mcv", code: "MCV", name: "平均红细胞体积（MCV）" },
    { id: "treatment", code: "MED", name: "B12 / 叶酸 / 铁剂治疗" },
  ],
  combinations: INITIAL_RESULT_COMBINATIONS.map((combination) => ({ ...combination, evidence: combination.evidence.map((item) => ({ ...item })) })),
})

type ConfigurationWizardProps = {
  guides: Guide[]
  notify: (message: string) => void
  step: ConfigStep
  setStep: React.Dispatch<React.SetStateAction<ConfigStep>>
}

const steps: Array<{ id: ConfigStep; number: string; label: string; description: string; icon: typeof FileText; region: ResultDisplayRegion }> = [
  { id: "basic", number: "01", label: "页面基本信息", description: "公共文字与引用", icon: FileText, region: "basic" },
  { id: "indicators", number: "02", label: "指标表格配置", description: "六项指标与条件", icon: ListChecks, region: "indicators" },
  { id: "results", number: "03", label: "结果内容配置", description: "十二个结果场景", icon: MessageSquareText, region: "results" },
]

const targetStep = (target: ResultDisplayTarget): ConfigStep => {
  if (target.startsWith("indicator-") && target !== "indicator-title") return "indicators"
  if (target === "summary" || target.startsWith("evidence-") && target !== "evidence-title") return "results"
  return "basic"
}
const targetElementId = (target: ResultDisplayTarget) => {
  if (target.startsWith("indicator-") && target !== "indicator-title") return `${target}-name`
  if (target.startsWith("evidence-") && target !== "evidence-title") return `result-${target}-label`
  const targets: Record<string, string> = {
    "page-title": "basic-page-title",
    "page-description": "basic-description",
    "indicator-title": "basic-indicator-title",
    "table-headings": "basic-column-indicator",
    "table-note": "basic-table-note",
    "evidence-title": "basic-evidence-title",
    references: "basic-guides",
    disclaimer: "basic-disclaimer",
    summary: "result-summary",
  }
  return targets[target] ?? "basic-page-title"
}

export function ConfigurationWizard({ guides, notify, step, setStep }: ConfigurationWizardProps) {
  const [configuration, setConfiguration] = useState(createInitialPageConfiguration)
  const [activeRegion, setActiveRegion] = useState<ResultDisplayRegion>("basic")
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null)
  const focusRequestId = useRef(0)
  const [scenarioId, setScenarioId] = useState(1)
  const tabRefs = useRef<Record<ConfigStep, HTMLButtonElement | null>>({ basic: null, indicators: null, results: null })

  const chooseStep = (next: ConfigStep) => {
    const region = steps.find((item) => item.id === next)?.region ?? "basic"
    setStep(next)
    setActiveRegion(region)
    setFocusRequest(null)
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`#configuration-preview [data-preview-region="${region}"]`)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center",
      })
    })
  }

  const activatePreviewTarget = (target: ResultDisplayTarget, region: ResultDisplayRegion) => {
    const nextStep = targetStep(target)
    setStep(nextStep)
    setActiveRegion(region)
    focusRequestId.current += 1
    setFocusRequest({ target, id: focusRequestId.current })
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const element = document.getElementById(targetElementId(target))
      element?.focus({ preventScroll: true })
      element?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" })
    }))
  }

  const handleStepKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index
    if (event.key === "ArrowRight") nextIndex = (index + 1) % steps.length
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + steps.length) % steps.length
    else if (event.key === "Home") nextIndex = 0
    else if (event.key === "End") nextIndex = steps.length - 1
    else return
    event.preventDefault()
    chooseStep(steps[nextIndex].id)
    tabRefs.current[steps[nextIndex].id]?.focus()
  }

  const currentIndex = steps.findIndex((item) => item.id === step)
  const currentStep = steps[currentIndex]

  return <div className={styles.wizardStack}>
    <section className={styles.pageHeading}><div><span className={styles.pageEyebrow}>结果页编辑工作台</span><h1>页面配置</h1><p>按三步维护结果页内容，编辑会即时映射到预览。</p></div></section>
    <div className={styles.wizardSteps} role="tablist" aria-label="页面配置步骤">
      {steps.map((item, index) => { const Icon = item.icon; return <button key={item.id} ref={(node) => { tabRefs.current[item.id] = node }} type="button" role="tab" id={`config-tab-${item.id}`} aria-controls={`config-panel-${item.id}`} aria-selected={step === item.id} tabIndex={step === item.id ? 0 : -1} className={`${styles.wizardStep} ${styles[`wizardStep${item.number}`]} ${step === item.id ? styles.wizardStepActive : ""}`} onClick={() => chooseStep(item.id)} onKeyDown={(event) => handleStepKeyDown(event, index)}><span>{item.number}</span><Icon size={17}/><strong>{item.label}</strong><small>{item.description}</small></button> })}
    </div>
    <div className={styles.wizardLayout}>
      <aside className={styles.previewColumn}>
        <div className={styles.previewColumnHeader}><div><Eye size={16}/><span>用户端结果页预览</span></div><span className={`${styles.previewRegionBadge} ${styles[`previewRegion${currentStep.number}`]}`}>当前编辑 · {currentStep.label}</span></div>
        <ConfigurationPreview id="configuration-preview" configuration={configuration} guides={guides} scenarioId={scenarioId} activeRegion={activeRegion} onActivate={activatePreviewTarget}/>
      </aside>
      <section className={styles.editorColumn} id={`config-panel-${step}`} role="tabpanel" aria-labelledby={`config-tab-${step}`}>
        {step === "basic" ? <BasicConfigStep configuration={configuration} setConfiguration={setConfiguration} guides={guides} notify={notify} onFocus={() => setActiveRegion("basic")}/> : null}
        {step === "indicators" ? <IndicatorConfigStep configuration={configuration} setConfiguration={setConfiguration} notify={notify} focusRequest={focusRequest} onFocus={() => setActiveRegion("indicators")}/> : null}
        {step === "results" ? <ResultContentStep configuration={configuration} setConfiguration={setConfiguration} notify={notify} scenarioId={scenarioId} setScenarioId={setScenarioId} focusRequest={focusRequest} onFocus={() => setActiveRegion("results")}/> : null}
        <nav className={styles.wizardFooter} aria-label="配置步骤导航">
          <button type="button" className={styles.secondaryButton} disabled={currentIndex === 0} onClick={() => chooseStep(steps[currentIndex - 1].id)}><ChevronLeft size={16}/>上一步</button>
          {currentIndex < steps.length - 1 ? <button type="button" className={styles.primaryButton} onClick={() => chooseStep(steps[currentIndex + 1].id)}>下一步：{steps[currentIndex + 1].label}<ChevronRight size={16}/></button> : null}
        </nav>
      </section>
    </div>
  </div>
}
