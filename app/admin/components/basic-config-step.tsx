"use client"

import { ArrowDown, ArrowUp, FileText, Plus, Save, X } from "lucide-react"
import { useState } from "react"
import styles from "../admin.module.css"
import { GuidePicker, type Guide } from "./guide-picker"
import type { PageConfiguration } from "./configuration-wizard"

type BasicConfigStepProps = {
  configuration: PageConfiguration
  setConfiguration: React.Dispatch<React.SetStateAction<PageConfiguration>>
  guides: Guide[]
  notify: (message: string) => void
  onFocus: () => void
}

export function BasicConfigStep({ configuration, setConfiguration, guides, notify, onFocus }: BasicConfigStepProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const { basic } = configuration
  const guideById = new Map(guides.map((guide) => [guide.id, guide]))
  const references = basic.referenceIds.map((id) => guideById.get(id)).filter((guide): guide is Guide => Boolean(guide))
  const updateBasic = (patch: Partial<PageConfiguration["basic"]>) => setConfiguration((current) => ({ ...current, basic: { ...current.basic, ...patch } }))
  const updateColumn = (key: keyof PageConfiguration["basic"]["columnLabels"], value: string) => setConfiguration((current) => ({ ...current, basic: { ...current.basic, columnLabels: { ...current.basic.columnLabels, [key]: value } } }))
  const moveReference = (index: number, direction: -1 | 1) => updateBasic({ referenceIds: basic.referenceIds.map((id, itemIndex, items) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return id
    if (itemIndex === index) return items[target]
    if (itemIndex === target) return items[index]
    return id
  }) })

  return <div className={styles.stepEditor} onFocusCapture={onFocus}>
    <header className={styles.stepHeader}><div><span>步骤 1 / 3</span><h2>页面基本信息</h2><p>维护结果页公共文字与引用，不涉及医学判断。</p></div><button type="button" className={styles.secondaryButton} onClick={() => notify("结果页内容已保存")}><Save size={15}/>保存</button></header>
    <section className={styles.editorSection}><div className={styles.editorSectionTitle}><span>页面开场</span><p>标题与说明用于帮助用户确认当前结果页用途。</p></div><div className={styles.fieldGrid}>
      <label>页面标题<input id="basic-page-title" maxLength={40} value={basic.pageTitle} onChange={(event) => updateBasic({ pageTitle: event.target.value })}/></label>
      <label className={styles.fieldWide}>页面说明<textarea id="basic-description" maxLength={200} value={basic.description} onChange={(event) => updateBasic({ description: event.target.value })}/></label>
    </div></section>
    <section className={styles.editorSection}><div className={styles.editorSectionTitle}><span>指标表格文字</span><p>只调整栏目名称和说明，动态患者结果仍来自系统字段。</p></div><div className={styles.fieldGrid}>
      <label className={styles.fieldWide}>区块标题<input id="basic-indicator-title" maxLength={30} value={basic.indicatorTitle} onChange={(event) => updateBasic({ indicatorTitle: event.target.value })}/></label>
      <label>第一列表头<input id="basic-column-indicator" maxLength={20} value={basic.columnLabels.indicator} onChange={(event) => updateColumn("indicator", event.target.value)}/></label>
      <label>第二列表头<input maxLength={20} value={basic.columnLabels.result} onChange={(event) => updateColumn("result", event.target.value)}/></label>
      <label>第三列表头<input maxLength={30} value={basic.columnLabels.reference} onChange={(event) => updateColumn("reference", event.target.value)}/></label>
      <label className={styles.fieldWide}>表格下方说明<textarea id="basic-table-note" maxLength={300} value={basic.tableNote} onChange={(event) => updateBasic({ tableNote: event.target.value })}/></label>
      <label className={styles.fieldWide}>证据区标题<input id="basic-evidence-title" maxLength={30} value={basic.evidenceTitle} onChange={(event) => updateBasic({ evidenceTitle: event.target.value })}/></label>
    </div></section>
    <section className={styles.editorSection}><div className={styles.editorSectionTitle}><span>指南与声明</span><p>引用顺序会同步到结果页预览。</p></div><div className={styles.referenceManager}>
      <div className={styles.referenceHeader}><span>主指南资料</span><button id="basic-guides" type="button" onClick={() => setPickerOpen(true)}><Plus size={14}/>选择参考文献</button></div>
      {references.length ? <div className={styles.referenceList}>{references.map((guide, index) => <div key={guide.id}><b>{index + 1}</b><FileText size={16}/><span><strong>{guide.title}（{guide.year}）</strong><small>{guide.citation}</small></span><div className={styles.referenceActions}><button type="button" aria-label={`上移${guide.title}`} disabled={index === 0} onClick={() => moveReference(index, -1)}><ArrowUp size={14}/></button><button type="button" aria-label={`下移${guide.title}`} disabled={index === references.length - 1} onClick={() => moveReference(index, 1)}><ArrowDown size={14}/></button><button type="button" aria-label={`移除${guide.title}`} onClick={() => updateBasic({ referenceIds: basic.referenceIds.filter((id) => id !== guide.id) })}><X size={15}/></button></div></div>)}</div> : <div className={styles.emptyState}>暂未添加结果页参考文献</div>}
    </div><label className={styles.stepField}>免责声明<textarea id="basic-disclaimer" maxLength={1000} value={basic.disclaimer} onChange={(event) => updateBasic({ disclaimer: event.target.value })}/></label></section>
    {pickerOpen ? <GuidePicker title="选择结果页参考文献" guides={guides} selectedIds={basic.referenceIds} multiple onConfirm={(ids) => { updateBasic({ referenceIds: ids }); setPickerOpen(false) }} onClose={() => setPickerOpen(false)}/> : null}
  </div>
}
