"use client"

import { PencilLine, Sparkles, SquareCheckBig } from "lucide-react"

export type ResultDisplayRegion = "basic" | "indicators" | "results"
export type ResultDisplayTarget =
  | "page-title"
  | "page-description"
  | "indicator-title"
  | "table-headings"
  | "table-note"
  | "evidence-title"
  | "references"
  | "disclaimer"
  | "summary"
  | `indicator-${string}`
  | `evidence-${number}`

export type ResultDisplayRow = {
  id: string
  label: string
  result: string
  reference: string
  tone: "matched" | "unmatched" | "unknown"
}

export type ResultDisplayEvidence = {
  label: string
  state: "符合" | "不符合" | "未知"
  text: string
}

type ResultDisplayProps = {
  description: string
  indicatorTitle: string
  columnLabels: { indicator: string; result: string; reference: string }
  tableNote: string
  rows: ResultDisplayRow[]
  evidenceTitle: string
  evidence: ResultDisplayEvidence[]
  resultTitle?: string
  summary: string
  references: string[]
  disclaimer: string
  showPath: boolean
  onPath?: () => void
  onReset?: () => void
  onActivate?: (target: ResultDisplayTarget, region: ResultDisplayRegion) => void
  activeRegion?: ResultDisplayRegion | null
  previewMode?: boolean
}

const regionStyles: Record<ResultDisplayRegion, { idle: string; active: string }> = {
  basic: { idle: "border-transparent opacity-[0.45]", active: "border-2 border-[#a64242] bg-[#fffafa] opacity-100 shadow-[0_0_0_3px_rgba(166,66,66,.12)]" },
  indicators: { idle: "border-transparent opacity-[0.45]", active: "border-2 border-[#176d5d] bg-[#f8fcfb] opacity-100 shadow-[0_0_0_3px_rgba(23,109,93,.12)]" },
  results: { idle: "border-transparent opacity-[0.45]", active: "border-2 border-[#315f9a] bg-[#f8faff] opacity-100 shadow-[0_0_0_3px_rgba(49,95,154,.12)]" },
}

export function ResultDisplay({
  description,
  indicatorTitle,
  columnLabels,
  tableNote,
  rows,
  evidenceTitle,
  evidence,
  resultTitle = "指标对照结果",
  summary,
  references,
  disclaimer,
  showPath,
  onPath,
  onReset,
  onActivate,
  activeRegion = null,
  previewMode = false,
}: ResultDisplayProps) {
  const editing = Boolean(onActivate)
  const regionClass = (region: ResultDisplayRegion) => editing
    ? `rounded-[10px] border transition-colors ${activeRegion === region ? regionStyles[region].active : regionStyles[region].idle}`
    : ""
  const activate = (target: ResultDisplayTarget, region: ResultDisplayRegion) => onActivate?.(target, region)
  const toneClass = (tone: ResultDisplayRow["tone"]) => tone === "matched" ? "text-[#bd24c4]" : tone === "unknown" ? "text-[#8b8f99]" : "text-[#59606d]"

  return (
    <>
      <div className="cbc-scrollbar flex-1 overflow-y-auto px-4 pb-36 pt-4">
        {editing ? (
          <button type="button" data-preview-region="basic" className={`w-full p-1 text-left ${regionClass("basic")}`} onClick={() => activate("page-description", "basic")}>
            <span className="text-[12.5px] leading-[1.7] text-[#6f7582]">{description}</span>
          </button>
        ) : <p className="text-[12.5px] leading-[1.7] text-[#6f7582]">{description}</p>}

        <div className={`mt-5 ${editing ? `p-1 ${regionClass("basic")}` : ""}`}>
          {editing ? <button type="button" className="flex w-full items-center gap-1.5 text-left text-[#c026d3]" onClick={() => activate("indicator-title", "basic")}><SquareCheckBig size={16}/><span className="text-[14.5px] font-semibold text-[#1f2430]">{indicatorTitle}</span></button> : <div className="flex items-center gap-1.5 text-[#c026d3]"><SquareCheckBig size={16}/><span className="text-[14.5px] font-semibold text-[#1f2430]">{indicatorTitle}</span></div>}
        </div>
        <div data-preview-region="indicators" className={`mt-2.5 overflow-hidden rounded-[10px] bg-white transition-all ${editing ? activeRegion === "indicators" ? "border-2 border-[#176d5d] opacity-100 shadow-[0_0_0_3px_rgba(23,109,93,.12)]" : "border border-transparent opacity-[0.45]" : "border border-[#f2c8ef]"}`}>
          <table className="w-full table-fixed border-collapse text-[11.5px] leading-[1.55]">
            <thead className="bg-[#bf25c3] text-white"><tr>
              {[columnLabels.indicator, columnLabels.result, columnLabels.reference].map((label, index) => <th key={index} className={`${index === 0 ? "w-[35%]" : index === 1 ? "w-[25%]" : "w-[40%]"} px-2 py-2.5 text-left font-semibold`}>{editing ? <button type="button" className="w-full text-left" onClick={() => activate("table-headings", "basic")}>{label}</button> : label}</th>)}
            </tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id} className="border-t border-[#f4dcf1] align-top">
              <td className="px-2 py-2.5 text-[#313744]">{editing ? <button type="button" className="w-full text-left" onClick={() => activate(`indicator-${row.id}`, "indicators")}>{row.label}</button> : row.label}</td>
              <td className="break-words px-2 py-2.5 font-semibold text-[#c026d3]">{row.result}</td>
              <td className={`break-words px-2 py-2.5 ${toneClass(row.tone)}`}>{editing ? <button type="button" className="w-full text-left" onClick={() => activate(`indicator-${row.id}`, "indicators")}>{row.reference}</button> : row.reference}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {editing ? <button type="button" className={`mt-2 w-full p-1 text-left ${regionClass("basic")}`} onClick={() => activate("table-note", "basic")}><span className="text-[10.5px] leading-[1.6] text-[#68707c]">{tableNote}</span></button> : <p className="mt-2 text-[10.5px] leading-[1.6] text-[#68707c]">{tableNote}</p>}

        <div className={`mt-6 ${editing ? `p-1 ${regionClass("basic")}` : ""}`}>
          {editing ? <button type="button" className="flex w-full items-center gap-1.5 text-left text-[#c026d3]" onClick={() => activate("evidence-title", "basic")}><PencilLine size={16}/><span className="text-[14.5px] font-semibold text-[#1f2430]">{evidenceTitle}</span></button> : <div className="flex items-center gap-1.5 text-[#c026d3]"><PencilLine size={16}/><span className="text-[14.5px] font-semibold text-[#1f2430]">{evidenceTitle}</span></div>}
        </div>
        <div data-preview-region="results" className="mt-2.5 grid gap-2.5">
          {evidence.map((item,index) => {
            const body = <><span className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${item.state === "符合" ? "bg-[#fdf2fb] text-[#c026d3]" : item.state === "未知" ? "bg-[#f0f1f3] text-[#858b95]" : "bg-[#f5f6f8] text-[#69707d]"}`}>{item.state === "符合" ? "✓" : item.state === "未知" ? "?" : "×"}</span><div><strong className="block text-[12.5px] text-[#303542]">{item.label} · {item.state}</strong>{item.text.split("\n").map((line,lineIndex)=><p key={lineIndex} className="mt-1 text-[11.5px] leading-[1.6] text-[#747b87]">{line}</p>)}</div></>
            return editing ? <button type="button" key={`${item.label}-${index}`} className={`grid grid-cols-[28px_1fr] gap-2.5 px-3 py-3 text-left ${regionClass("results")}`} onClick={() => activate(`evidence-${index}`, "results")}>{body}</button> : <article key={`${item.label}-${index}`} className="grid grid-cols-[28px_1fr] gap-2.5 rounded-[10px] border border-[#e5e7ec] bg-white px-3 py-3">{body}</article>
          })}
        </div>

        {editing ? <button type="button" className={`mt-4 w-full px-3.5 py-3.5 text-left ${regionClass("results")}`} onClick={() => activate("summary", "results")}><span className="flex items-center gap-2 text-[#315f9a]"><Sparkles size={17}/><strong className="text-[14px]">{resultTitle}</strong></span><span className="mt-2 block text-[13.5px] font-medium leading-[1.7] text-[#315f9a]">{summary}</span></button> : <section className="mt-4 rounded-[10px] border-2 border-[#f471ec] bg-[#fff8ff] px-3.5 py-3.5"><div className="flex items-center gap-2 text-[#ba20c1]"><Sparkles size={17}/><strong className="text-[14px]">{resultTitle}</strong></div><p className="mt-2 text-[13.5px] font-medium leading-[1.7] text-[#bd24c4]">{summary}</p></section>}
        <div className={`mt-4 space-y-1 text-[10.5px] leading-[1.6] text-[#686f7b] ${editing ? `p-1 ${regionClass("basic")}` : ""}`}>{references.map((reference,index) => editing ? <button type="button" onClick={() => activate("references", "basic")} className="block w-full text-left" key={`${reference}-${index}`}>[{index+1}] {reference}</button> : <p key={`${reference}-${index}`}>[{index+1}] {reference}</p>)}</div>
        {editing ? <button type="button" className={`mt-3 w-full p-1 text-left ${regionClass("basic")}`} onClick={() => activate("disclaimer", "basic")}><span className="block rounded-[8px] bg-white px-3 py-2.5 text-[10.5px] leading-[1.65] text-[#68707c]">{disclaimer}</span></button> : <p className="mt-3 rounded-[8px] bg-white px-3 py-2.5 text-[10.5px] leading-[1.65] text-[#68707c]">{disclaimer}</p>}
      </div>
      <div className="shrink-0 border-t border-[#ececf0] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
        <div className="grid gap-2.5">
          {showPath ? <button type="button" disabled={previewMode} onClick={onPath} className="min-h-11 rounded-full border border-[#f0b6eb] bg-[#fff4ff] text-[13px] font-semibold text-[#b51cbd]">查看MDS诊疗路径</button> : null}
          <button type="button" disabled={previewMode} onClick={onReset} className="w-full rounded-full bg-[#c026d3] py-3.5 text-[15px] font-semibold text-white transition-colors active:bg-[#a81cb8]">新建筛查</button>
        </div>
      </div>
    </>
  )
}
