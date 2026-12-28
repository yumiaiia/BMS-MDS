"use client"

import { Download, Search } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  DEMO_STORAGE_KEY,
  readDemoData,
  recordDemoExport,
  type ComplianceEvent,
  type DemoComplianceFilters,
  type DemoExportAudit,
  type DemoUser,
} from "@/lib/prototype-data"
import { downloadWorkbook, type WorkbookSheet } from "@/lib/workbook"
import styles from "../admin.module.css"
import { ExportTemplate } from "./export-template"

const SOURCE_LABELS = { certificate: "证书注册", wechat: "微信登录" } satisfies Record<DemoUser["source"], string>
const EVENT_LABELS = {
  agreement: "用户协议同意",
  privacy: "隐私政策同意",
  information: "隐私政策知悉",
  "patient-consent": "患者授权确认",
} satisfies Record<ComplianceEvent["type"], string>
const CERT_LABELS = { qualification: "医师资格证书", practice: "医师执业证书" } as const
const EMPTY_FILTERS: DemoComplianceFilters = { start: "", end: "", query: "", source: "", type: "" }
const DOCTOR_COLUMNS = ["用户业务 ID", "来源", "姓名", "医院", "科室", "证书类型", "证书编号", "创建时间"]
const DOCTOR_EXPORT_COLUMNS = ["用户业务 ID", "来源", "姓名", "医院", "科室", "证书类型", "证书编号", "创建时间（北京时间）"]
const DOCTOR_TEMPLATE_SHEETS: readonly WorkbookSheet[] = [{
  name: "医生用户",
  rows: [
    DOCTOR_EXPORT_COLUMNS,
    ["DOC-DEMO-001", SOURCE_LABELS.certificate, "示例医生", "示例医院", "内科", CERT_LABELS.qualification, "000000000000000000000001", "2026-01-02 10:00:00"],
    ["DOC-DEMO-002", SOURCE_LABELS.wechat, null, null, null, null, null, "2026-01-01 09:00:00"],
  ],
}]
const COMPLIANCE_COLUMNS = ["用户业务 ID", "来源", "事件名称", "确认时间（北京时间）"]
const DASH = "—"
const beijingTime = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
})

function formatTime(value: string) {
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ""
  const { year, month, day, hour, minute, second } = Object.fromEntries(beijingTime.formatToParts(timestamp).map(({ type, value }) => [type, value]))
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

function sortNewest<T>(entries: T[], readTime: (entry: T) => string) {
  return entries.map((entry) => {
    const timestamp = Date.parse(readTime(entry))
    return { entry, timestamp: Number.isFinite(timestamp) ? timestamp : -Infinity }
  }).sort((a, b) => b.timestamp - a.timestamp).map(({ entry }) => entry)
}

function useDemoSnapshot() {
  const [snapshot, setSnapshot] = useState<ReturnType<typeof readDemoData> | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const refresh = useCallback(() => {
    try {
      setSnapshot(readDemoData())
      setReadFailed(false)
    } catch {
      setSnapshot(null)
      setReadFailed(true)
    }
  }, [])

  useEffect(() => {
    refresh()
    function onStorage(event: StorageEvent) {
      if (event.key === DEMO_STORAGE_KEY || event.key === null) refresh()
    }
    window.addEventListener("storage", onStorage)
    window.addEventListener("focus", refresh)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("focus", refresh)
    }
  }, [refresh])

  return { snapshot, readFailed, refresh }
}

function SearchField({ query, onChange, label }: { query: string; onChange: (query: string) => void; label: string }) {
  return <label className={styles.searchField}>
    <Search size={15} aria-hidden="true" />
    <input type="search" aria-label={label} placeholder={label} maxLength={100} value={query} onChange={(event) => onChange(event.target.value)} />
  </label>
}

function SourceFilter({ source, onChange }: { source: string; onChange: (source: string) => void }) {
  return <select value={source} onChange={(event) => onChange(event.target.value)} aria-label="来源">
    <option value="">全部来源</option>
    {Object.entries(SOURCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </select>
}

function Ledger({ label, columns, empty, children }: { label: string; columns: string[]; empty: string; children: React.ReactNode }) {
  return <section className={`${styles.dataTable} ${styles.ledger}`}>
    <div className={styles.ledgerScroll} tabIndex={0} role="region" aria-label={label}>
      <table className={styles.ledgerTable}>
        <thead><tr>{columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
    {empty ? <div className={styles.emptyState} role="status">{empty}</div> : null}
  </section>
}

export function DoctorsManagement({ canExport }: { canExport: boolean }) {
  const { snapshot, readFailed } = useDemoSnapshot()
  const [filters, setFilters] = useState({ query: "", source: "", date: "" })
  const [notice, setNotice] = useState("")
  const { query, source, date } = filters

  const rows = useMemo(() => {
    const search = query.trim().toLowerCase()
    const users = (snapshot?.users ?? []).filter((user) => (
      (!source || user.source === source) &&
      (!date || formatTime(user.createdAt).slice(0, 10) === date) &&
      (!search || user.id.toLowerCase().includes(search) || (user.source === "certificate" && user.name.toLowerCase().includes(search)))
    ))
    return sortNewest(users, (user) => user.createdAt)
  }, [snapshot, query, source, date])
  const exportDisabled = readFailed || !snapshot || rows.length === 0

  function updateFilter(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }))
    setNotice("")
  }

  function exportCurrent() {
    if (!canExport || exportDisabled) return
    try {
      const exportRows = rows.map((user) => {
        const profile = user.source === "certificate" ? user : null
        return [
          user.id,
          SOURCE_LABELS[user.source],
          profile?.name ?? null,
          profile?.hospital ?? null,
          profile?.department ?? null,
          profile ? CERT_LABELS[profile.certType] : null,
          profile?.certNo ?? null,
          formatTime(user.createdAt),
        ]
      })
      downloadWorkbook(
        [{ name: "医生用户", rows: [DOCTOR_EXPORT_COLUMNS, ...exportRows] }],
        `医生用户-${formatTime(new Date().toISOString()).slice(0, 10)}.xlsx`,
      )
      setNotice(`已发起 Excel 下载，包含 ${rows.length} 位用户。`)
    } catch {
      setNotice("导出失败，请重试。")
    }
  }

  return <div className={styles.stack}>
    <section className={styles.pageHeading}>
      <div><h1>医生用户管理</h1><p>查看医生用户资料和完整证书编号。创建时间按北京时间展示。</p></div>
      <div className={styles.exportActions}>
        <ExportTemplate
          title="医生用户导出模板示例"
          description="示例使用虚构数据。证书编号按文本导出，保留开头的 0 和全部位数；微信登录未收集的资料留空。"
          filename="医生用户-模板示例.xlsx"
          sheets={DOCTOR_TEMPLATE_SHEETS}
        />
        {canExport ? <button type="button" className={styles.primaryButton} disabled={exportDisabled} onClick={exportCurrent}>
          <Download size={16} aria-hidden="true" />导出当前结果
        </button> : null}
      </div>
    </section>
    <section className={`${styles.toolbar} ${styles.ledgerToolbar}`} aria-label="医生用户筛选">
      <SearchField label="搜索姓名或用户业务 ID" query={query} onChange={(value) => updateFilter("query", value)} />
      <SourceFilter source={source} onChange={(value) => updateFilter("source", value)} />
      <div className={`${styles.dateFilter} ${styles.ledgerDates}`}>
        <label>创建日期<input type="date" value={date} onChange={(event) => updateFilter("date", event.target.value)} /></label>
      </div>
      {snapshot ? <span>共 {rows.length} 位用户</span> : null}
    </section>
    {notice ? <div className={styles.dashboardNotice} role="status">{notice}</div> : null}
    <Ledger label="医生用户列表" columns={DOCTOR_COLUMNS} empty={readFailed ? "无法读取医生用户，请刷新页面后重试。" : !snapshot ? "正在读取医生用户…" : rows.length ? "" : "没有符合条件的医生用户。"}>
      {rows.map((user) => {
        const profile = user.source === "certificate" ? user : null
        return <tr key={user.id}>
          <td className={styles.ledgerId}>{user.id}</td>
          <td>{SOURCE_LABELS[user.source]}</td>
          <td>{profile?.name || DASH}</td>
          <td>{profile?.hospital || DASH}</td>
          <td>{profile?.department || DASH}</td>
          <td>{profile ? CERT_LABELS[profile.certType] : DASH}</td>
          <td className={styles.ledgerId}>{profile?.certNo || DASH}</td>
          <td className={styles.ledgerTime}>{formatTime(user.createdAt) || DASH}</td>
        </tr>
      })}
    </Ledger>
  </div>
}

function complianceRow(event: ComplianceEvent) {
  return [event.userId, SOURCE_LABELS[event.source], EVENT_LABELS[event.type], formatTime(event.confirmedAt)]
}

function auditScope(filters: DemoComplianceFilters) {
  return [
    filters.start || filters.end ? `${filters.start || "不限"} 至 ${filters.end || "不限"}` : "不限日期",
    filters.query ? "指定业务 ID" : "不限用户",
    SOURCE_LABELS[filters.source as DemoUser["source"]] || "全部来源",
    EVENT_LABELS[filters.type as ComplianceEvent["type"]] || "全部类型",
  ].join(" · ")
}

function ExportAudit({ entries }: { entries: DemoExportAudit[] }) {
  const rows = useMemo(() => sortNewest(entries, (entry) => entry.at), [entries])
  return <details className={styles.ledgerAudit}>
    <summary>下载审计 · {rows.length} 条</summary>
    <Ledger label="下载审计明细" columns={["操作者", "发起时间（北京时间）", "筛选范围", "匹配条数", "结果"]} empty={rows.length ? "" : "暂无下载审计。"}>
      {rows.map((entry) => <tr key={entry.id}>
        <td>{entry.actor}</td><td className={styles.ledgerTime}>{formatTime(entry.at) || DASH}</td>
        <td>{auditScope(entry.filters)}</td><td>{entry.rowCount}</td>
        <td><span className={entry.outcome === "success" ? styles.enabledBadge : styles.disabledBadge}>{entry.outcome === "success" ? "已发起下载" : "失败"}</span></td>
      </tr>)}
    </Ledger>
  </details>
}

export function ComplianceManagement({ canExport, actor }: { canExport: boolean; actor: string }) {
  const { snapshot, readFailed, refresh } = useDemoSnapshot()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [notice, setNotice] = useState("")
  const { start, end, query, source, type } = filters
  const invalidDates = Boolean(start && end && start > end)
  const rows = useMemo(() => {
    if (invalidDates) return []
    const search = query.trim().toLowerCase()
    const matches = (snapshot?.events ?? []).filter((event) => {
      if ((source && event.source !== source) || (type && event.type !== type) || (search && !event.userId.toLowerCase().includes(search))) return false
      if (!start && !end) return true
      const date = formatTime(event.confirmedAt).slice(0, 10)
      return Boolean(date && (!start || date >= start) && (!end || date <= end))
    })
    return sortNewest(matches, (event) => event.confirmedAt).map((event) => ({ id: event.id, cells: complianceRow(event) }))
  }, [snapshot, invalidDates, start, end, query, source, type])

  function updateFilter(key: keyof DemoComplianceFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }))
    setNotice("")
  }

  function exportCurrent() {
    if (!canExport || !snapshot || invalidDates) return
    let outcome: DemoExportAudit["outcome"] = "failed"
    try {
      downloadWorkbook(
        [{ name: "合规记录", rows: [COMPLIANCE_COLUMNS, ...rows.map(({ cells }) => cells)] }],
        `合规记录-${formatTime(new Date().toISOString()).slice(0, 10)}.xlsx`,
      )
      outcome = "success"
    } catch {
      // Browser download setup or workbook construction failed; record the attempt below.
    }

    try {
      recordDemoExport({ actor, filters: { ...filters, query: query.trim() }, rowCount: rows.length, outcome })
      refresh()
      setNotice(outcome === "success" ? `已发起 Excel 下载，包含 ${rows.length} 条记录。` : "未能导出 Excel。请重试，或缩小筛选范围后再导出。")
    } catch {
      setNotice(outcome === "success" ? "已发起下载，但无法保存审计记录。" : "未能导出 Excel，也无法保存审计记录。")
    }
  }

  return <div className={styles.stack}>
    <section className={styles.pageHeading}>
      <div><h1>合规记录</h1><p>每行记录一次独立确认。授权确认仅记录用户操作，不含患者或报告信息。</p></div>
      {canExport ? <button type="button" className={styles.primaryButton} disabled={!snapshot || invalidDates} onClick={exportCurrent}>
        <Download size={16} aria-hidden="true" />导出当前结果 (.xlsx)
      </button> : null}
    </section>
    <section className={`${styles.toolbar} ${styles.ledgerToolbar}`} aria-label="合规记录筛选">
      <SearchField label="搜索用户业务 ID" query={query} onChange={(value) => updateFilter("query", value)} />
      <SourceFilter source={source} onChange={(value) => updateFilter("source", value)} />
      <select value={type} onChange={(event) => updateFilter("type", event.target.value)} aria-label="合规事件类型">
        <option value="">全部类型</option>
        {Object.entries(EVENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <div className={`${styles.dateFilter} ${styles.ledgerDates}`} role="group" aria-label="确认日期区间（北京时间）">
        <label>开始日期<input type="date" value={start} aria-invalid={invalidDates} onChange={(event) => updateFilter("start", event.target.value)} /></label>
        <label>结束日期<input type="date" value={end} aria-invalid={invalidDates} onChange={(event) => updateFilter("end", event.target.value)} /></label>
      </div>
      {snapshot && !invalidDates ? <span>共 {rows.length} 条事件</span> : null}
    </section>
    {invalidDates ? <div className={styles.dashboardNotice} role="alert">开始日期不得晚于结束日期。</div> : null}
    {notice ? <div className={styles.dashboardNotice} role="status">{notice}</div> : null}
    <Ledger label="合规事件列表" columns={COMPLIANCE_COLUMNS} empty={readFailed ? "无法读取合规记录，请刷新页面后重试。" : !snapshot ? "正在读取合规记录…" : invalidDates ? "请调整日期区间后查看记录。" : rows.length ? "" : "没有符合条件的合规记录。"}>
      {rows.map(({ id, cells }) => <tr key={id}>
        {cells.map((value, index) => <td key={COMPLIANCE_COLUMNS[index]} className={index === 3 ? styles.ledgerTime : index === 0 ? styles.ledgerId : undefined}>{value || DASH}</td>)}
      </tr>)}
    </Ledger>
    {snapshot ? <ExportAudit entries={snapshot.exports} /> : null}
  </div>
}
