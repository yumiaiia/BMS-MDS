"use client"

import { FileText, Search, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import styles from "../admin.module.css"

export type Guide = {
  id: number
  title: string
  year: string
  citation: string
  size: string
}

type GuidePickerProps = {
  title: string
  guides: Guide[]
  selectedIds: number[]
  multiple: boolean
  onConfirm: (ids: number[]) => void
  onClose: () => void
}

export function GuidePicker({ title, guides, selectedIds, multiple, onConfirm, onClose }: GuidePickerProps) {
  const [draftIds, setDraftIds] = useState(selectedIds)
  const [query, setQuery] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    searchRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current()
        return
      }
      if (event.key !== "Tab" || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      trigger?.focus()
    }
  }, [])

  const normalizedQuery = query.toLowerCase()
  const visible = useMemo(() => guides.filter((guide) => `${guide.title}${guide.year}${guide.citation}`.toLowerCase().includes(normalizedQuery)), [guides, normalizedQuery])
  const selectedIdSet = useMemo(() => new Set(draftIds), [draftIds])
  const toggle = (id: number) => setDraftIds((current) => multiple
    ? current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    : [id])

  return <div className={styles.modalBackdrop} role="presentation" onMouseDown={onClose}>
    <section ref={dialogRef} className={`${styles.modal} ${styles.guidePickerModal}`} role="dialog" aria-modal="true" aria-labelledby="guide-picker-title" onMouseDown={(event) => event.stopPropagation()}>
      <div className={styles.modalHeader}><h2 id="guide-picker-title">{title}</h2><button type="button" aria-label="关闭" onClick={onClose}><X size={18}/></button></div>
      <div className={styles.guidePickerBody}>
        <label className={styles.searchField}><Search size={15}/><input ref={searchRef} name="guide-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索文件名、年份或引用格式"/></label>
        <div className={styles.guidePickerList}>{visible.map((guide) => <label key={guide.id} className={selectedIdSet.has(guide.id) ? styles.guidePickerSelected : ""}><input type={multiple ? "checkbox" : "radio"} name="guide-selection" checked={selectedIdSet.has(guide.id)} onChange={() => toggle(guide.id)}/><FileText size={17}/><span><strong>{guide.title}</strong><small>{guide.year} · {guide.citation || "未填写引用格式"}</small></span></label>)}{visible.length === 0 ? <div className={styles.emptyState}>没有匹配的指南文件</div> : null}</div>
      </div>
      <div className={styles.modalFooter}><span>已选择 {draftIds.length} 项</span><button type="button" className={styles.secondaryButton} onClick={onClose}>取消</button><button type="button" className={styles.primaryButton} disabled={!multiple && draftIds.length === 0} onClick={() => onConfirm(draftIds)}>确认选择</button></div>
    </section>
  </div>
}
