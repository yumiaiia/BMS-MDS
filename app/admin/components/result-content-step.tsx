"use client"

import { ArrowDown, ArrowUp, ChevronRight, Plus, Save, Trash2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { ResultCombination, ResultEvidence } from "@/lib/result-content"
import type { MatchState } from "@/lib/screening-rules"
import styles from "../admin.module.css"
import type { FocusRequest, PageConfiguration } from "./configuration-wizard"

const contentVariables = [
  { token: "{duration_threshold}", label: "持续时间阈值", example: "4个月" },
  { token: "{hgb_value}", label: "报告HGB结果", example: "108 g/L" },
  { token: "{mcv_value}", label: "报告MCV结果", example: "85.1" },
  { token: "{mcv_threshold_source}", label: "MCV阈值来源", example: "固定阈值 80 fL" },
  { token: "{anc_value}", label: "报告ANC结果", example: "1.2×10⁹/L" },
  { token: "{plt_value}", label: "报告PLT结果", example: "120×10⁹/L" },
  { token: "{treatment_weeks}", label: "治疗疗程", example: "6周" },
  { token: "{treatment_status}", label: "治疗情况", example: "改善有限" },
  { token: "{abnormal_indicators}", label: "异常指标名称", example: "ANC、PLT" },
]
const contentVariableTokens = new Set(contentVariables.map((variable) => variable.token))

type ResultContentStepProps = {
  configuration: PageConfiguration
  setConfiguration: React.Dispatch<React.SetStateAction<PageConfiguration>>
  notify: (message: string) => void
  scenarioId: number
  setScenarioId: (id: number) => void
  focusRequest: FocusRequest | null
  onFocus: () => void
}

export function ResultContentStep({ configuration, setConfiguration, notify, scenarioId, setScenarioId, focusRequest, onFocus }: ResultContentStepProps) {
  const [expandedEvidence, setExpandedEvidence] = useState(0)
  const [variablesOpen, setVariablesOpen] = useState(false)
  const [activeTarget, setActiveTarget] = useState("summary")
  const textRefs = useRef<Record<string, HTMLTextAreaElement | null>>({})
  const current = configuration.combinations.find((item) => item.id === scenarioId) ?? configuration.combinations[0]

  useEffect(() => {
    const target = focusRequest?.target
    if (!target?.startsWith("evidence-") || target === "evidence-title") return
    setExpandedEvidence(Number(target.replace("evidence-", "")))
  }, [focusRequest])

  const updateCurrent = (patch: Partial<Pick<ResultCombination, "evidence" | "summary" | "showPath">>) => setConfiguration((config) => ({
    ...config,
    combinations: config.combinations.map((item) => item.id === current.id ? { ...item, ...patch } : item),
  }))
  const updateEvidence = (index: number, patch: Partial<ResultEvidence>) => updateCurrent({ evidence: current.evidence.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) })
  const addEvidence = () => {
    const next = [...current.evidence, { label: "新增指标证据", state: "未知" as MatchState, text: "" }]
    updateCurrent({ evidence: next })
    setExpandedEvidence(next.length - 1)
  }
  const removeEvidence = (index: number) => {
    if (current.evidence.length === 1) { notify("每个结果场景至少保留1条指标证据"); return }
    if (!window.confirm(`确认删除“${current.evidence[index].label}”证据吗？`)) return
    updateCurrent({ evidence: current.evidence.filter((_, itemIndex) => itemIndex !== index) })
    setExpandedEvidence(Math.max(0, index - 1))
  }
  const moveEvidence = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= current.evidence.length) return
    const next = [...current.evidence]
    ;[next[index], next[target]] = [next[target], next[index]]
    updateCurrent({ evidence: next })
    setExpandedEvidence(target)
  }
  const saveCurrent = () => {
    if (!current.summary.trim()) { notify("请填写结果总结"); return }
    if (current.evidence.some((item) => !item.label.trim() || !item.text.trim())) { notify("请填写完整的证据名称和具体内容"); return }
    const content = [current.summary, ...current.evidence.map((item) => item.text)].join("\n")
    const variables = content.match(/\{[^{}]+\}/g) ?? []
    if (variables.some((token) => !contentVariableTokens.has(token))) { notify("内容中存在未支持的变量"); return }
    notify(`结果场景${current.id}已保存并生效`)
  }
  const insertVariable = (token: string) => {
    const target = textRefs.current[activeTarget]
    if (activeTarget === "summary") {
      const start = target?.selectionStart ?? current.summary.length
      const end = target?.selectionEnd ?? current.summary.length
      updateCurrent({ summary: `${current.summary.slice(0, start)}${token}${current.summary.slice(end)}` })
      window.requestAnimationFrame(() => {
        const next = textRefs.current.summary
        next?.focus()
        next?.setSelectionRange(start + token.length, start + token.length)
      })
      return
    }
    const index = Number(activeTarget.replace("evidence-", ""))
    const value = current.evidence[index]?.text ?? ""
    const start = target?.selectionStart ?? value.length
    const end = target?.selectionEnd ?? value.length
    updateEvidence(index, { text: `${value.slice(0, start)}${token}${value.slice(end)}` })
    window.requestAnimationFrame(() => {
      const next = textRefs.current[activeTarget]
      next?.focus()
      next?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  return <div className={styles.stepEditor} onFocusCapture={onFocus}>
    <header className={styles.stepHeader}><div><span>步骤 3 / 3</span><h2>结果内容配置</h2><p>场景关系固定，只编辑命中后的证据与结果内容。</p></div></header>
    <div className={styles.resultWorkspace}>
      <nav className={styles.scenarioRail} aria-label="结果场景列表">
        <div className={styles.scenarioRailTitle}><span>结果场景</span><b>{configuration.combinations.length}</b></div>
        {configuration.combinations.map((item) => <button type="button" aria-current={item.id === current.id ? "true" : undefined} key={item.id} className={item.id === current.id ? styles.scenarioActive : ""} onClick={() => { setScenarioId(item.id); setExpandedEvidence(0) }}><b>{String(item.id).padStart(2, "0")}</b><span><strong>{item.name}</strong></span><ChevronRight size={14}/></button>)}
      </nav>
      <div className={styles.resultEditorPane}>
        <div className={styles.resultEditorHeader}><div><span>场景 {String(current.id).padStart(2, "0")}</span><h3>{current.name}</h3></div><div><label className={styles.pathVisibility}><input type="checkbox" checked={current.showPath} onChange={() => updateCurrent({ showPath: !current.showPath })}/>展示诊疗路径入口</label><button type="button" className={styles.secondaryButton} onClick={saveCurrent}><Save size={15}/>保存</button></div></div>
        <div className={styles.resultEditorScroll}>
          <div className={styles.conditionChips}><span>命中条件（只读）</span><div>{current.conditions.map((condition) => <b key={condition}>{condition}</b>)}</div></div>
          <section className={styles.resultEditSection}>
            <div className={styles.evidenceSectionHeader}><h4>根据指标对照</h4><button type="button" onClick={addEvidence}><Plus size={14}/>新增证据</button></div>
            <div className={styles.evidenceAccordion}>{current.evidence.map((item, index) => <article key={`${current.id}-${index}`}>
              <button type="button" aria-expanded={expandedEvidence === index} aria-controls={`result-evidence-${index}-panel`} onClick={() => setExpandedEvidence(index)}><span><strong>{item.label}</strong><small>{item.text.split("\n")[0]}</small></span><i className={item.state === "符合" ? styles.goodTag : item.state === "不符合" ? styles.badTag : styles.neutralTag}>{item.state}</i><ChevronRight size={14}/></button>
              {expandedEvidence === index ? <div id={`result-evidence-${index}-panel`} className={styles.evidenceEditorFields}><div className={styles.evidenceMetaRow}><label>证据名称<input id={`result-evidence-${index}-label`} maxLength={50} value={item.label} onChange={(event) => updateEvidence(index, { label: event.target.value })}/></label><label>对照状态<select value={item.state} onChange={(event) => updateEvidence(index, { state: event.target.value as MatchState })}><option>符合</option><option>不符合</option><option>未知</option></select></label><div className={styles.evidenceActions}><button type="button" aria-label={`上移${item.label}`} disabled={index === 0} onClick={() => moveEvidence(index, -1)}><ArrowUp size={14}/></button><button type="button" aria-label={`下移${item.label}`} disabled={index === current.evidence.length - 1} onClick={() => moveEvidence(index, 1)}><ArrowDown size={14}/></button><button type="button" aria-label={`删除${item.label}`} disabled={current.evidence.length === 1} onClick={() => removeEvidence(index)}><Trash2 size={14}/></button></div></div><label>具体内容<textarea maxLength={1000} ref={(node) => { textRefs.current[`evidence-${index}`] = node }} value={item.text} onFocus={() => setActiveTarget(`evidence-${index}`)} onChange={(event) => updateEvidence(index, { text: event.target.value })}/></label></div> : null}
            </article>)}</div>
          </section>
          <section className={styles.resultEditSection}><h4>指标对照结果</h4><textarea id="result-summary" className={styles.summaryInput} maxLength={1000} ref={(node) => { textRefs.current.summary = node }} value={current.summary} onFocus={() => setActiveTarget("summary")} onChange={(event) => updateCurrent({ summary: event.target.value })}/></section>
          <button type="button" className={styles.variableToggle} aria-expanded={variablesOpen} onClick={() => setVariablesOpen((value) => !value)}><Plus size={14}/>插入变量</button>
          {variablesOpen ? <div className={styles.variablePicker}><span>点击变量插入当前编辑框</span><div>{contentVariables.map((variable) => <button type="button" key={variable.token} onClick={() => insertVariable(variable.token)}><strong>{variable.label}</strong><small>{variable.token} · 示例：{variable.example}</small></button>)}</div></div> : null}
        </div>
      </div>
    </div>
  </div>
}
