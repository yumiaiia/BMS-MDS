"use client"

import {
  Check,
  ChevronRight,
  CircleAlert,
  Download,
  FileText,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Plus,
  Pencil,
  ArrowDown,
  ArrowUp,
  Upload,
  Trash2,
  ShieldCheck,
  Users,
  Save,
  Settings2,
  Stethoscope,
  X,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  applyDashboardFilter,
  createDashboardSource,
  formatDashboardPercent,
  getBeijingDate,
  isValidDashboardRange,
  millisecondsToNextBeijingDay,
  recentDashboardDates,
  summarizeDashboard,
  type DashboardFilter,
  type DashboardRange,
  type DateRange,
  type TrendBucket,
} from "@/lib/dashboard-summary"
import { INITIAL_RESULT_COMBINATIONS, type ResultCombination } from "@/lib/result-content"
import { downloadWorkbook, type WorkbookSheet } from "@/lib/workbook"
import styles from "./admin.module.css"
import { AdminLogin } from "./components/admin-login"
import { ConfigurationWizard, type ConfigStep } from "./components/configuration-wizard"
import { ExportTemplate } from "./components/export-template"
import { GuidePicker, type Guide } from "./components/guide-picker"
import { RoleManagement, initialAdminRoles } from "./components/role-management"
import { ComplianceManagement, DoctorsManagement } from "./components/compliance-management"
import { UserManagement, canRoleExportCompliance, canRoleExportDashboard, canRoleExportDoctors, initialAdminUsers, type AdminSection } from "./components/user-management"

type PathGroup = {
  id: number
  title: string
  rule: string
  items: string[]
}

const navItems = [
  { id: "dashboard" as const, label: "数据看板", icon: LayoutDashboard },
  { id: "configuration" as const, label: "页面配置", icon: Settings2 },
  { id: "pathway" as const, label: "诊疗路径管理", icon: Stethoscope },
  { id: "guides" as const, label: "指南管理", icon: Library },
  { id: "doctors" as const, label: "医生用户", icon: Users },
  { id: "compliance" as const, label: "合规记录", icon: FileText },
  { id: "users" as const, label: "后台账号管理", icon: Users },
  { id: "roles" as const, label: "角色管理", icon: ShieldCheck },
]

const initialResultCombinations: ResultCombination[] = INITIAL_RESULT_COMBINATIONS

const initialGuides: Guide[] = [
  { id: 1, title: "MDS中国指南（2026年版）.pdf", year: "2026", citation: "中华医学会血液学分会. 骨髓增生异常肿瘤诊断与治疗中国指南（2026年版）[J]. 中华血液学杂志, 2026, 47(02): 105-116.", size: "3.8 MB" },
  { id: 2, title: "MDS血常规筛查模型.pdf", year: "2026", citation: "MDS血常规筛查模型产品医学口径.", size: "1.2 MB" },
  { id: 3, title: "ANC与PLT新增输出口径.docx", year: "2026", citation: "MDS辅助筛查输出话术（ANC与PLT版）.", size: "86 KB" },
]

const initialPathGroups: PathGroup[] = [
  { id: 1, title: "必要条件", rule: "全部满足", items: ["一系或多系血细胞减少持续达到当前配置阈值（如检出原始细胞增多或MDS相关细胞遗传学异常，可结合指南进一步评估）", "排除其他可导致血细胞减少和发育异常的造血及非造血系统疾病"] },
  { id: 2, title: "MDS相关（主要）标准", rule: "至少满足一条", items: ["发育异常：骨髓涂片中红细胞系、粒细胞系、巨核细胞系发育异常细胞的比例≥10%", "环状铁粒幼红细胞占有核红细胞比例≥15%，或≥5%且同时伴有SF3B1突变", "原始细胞：骨髓涂片原始细胞达5%～19%（或外周血涂片2%～19%）", "常规核型分析或FISH检出有MDS诊断意义的染色体异常"] },
  { id: 3, title: "辅助标准", rule: "至少满足两条", items: ["骨髓活检切片的形态学或免疫组化结果支持MDS诊断", "骨髓细胞流式细胞术发现多个MDS相关表型异常", "基因测序检出MDS相关基因突变，提示存在髓系细胞克隆群体"] },
]

function PageHeading({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <section className={styles.pageHeading}><div><h1>{title}</h1>{description ? <p>{description}</p> : null}</div>{children}</section>
}

const ABNORMAL_INDICATORS = [
  ["HGB降低", "血红蛋白低于检验参考性别阈值"],
  ["ANC降低", "中性粒细胞绝对计数低于阈值"],
  ["PLT降低", "血小板计数低于阈值"],
  ["两系及以上减少", "HGB、ANC、PLT中至少两项降低"],
] as const

function dashboardWorkbook(data: ReturnType<typeof summarizeDashboard>, rangeLabel: string): WorkbookSheet[] {
  const ratio = (value: number, total: number) => total === 0 ? null : { percent: value / total }
  return [
    { name: "汇总与口径", rows: [
      ["项目", "数值", "分母（份）", "占比／变化率", "口径或说明"],
      ["数据来源", "原型演示数据", null, null, "仅为匿名聚合，不含逐次筛查明细"],
      ["统计区间", `${data.dates.start} 至 ${data.dates.end}`, null, null, `${rangeLabel}；按完成时间和北京时间自然日聚合，起止日均包含`],
      ["上一周期", `${data.previousDates.start} 至 ${data.previousDates.end}`, null, null, "紧邻当前周期、等长且不重叠"],
      ["筛查报告数（份）", data.count, data.previousCount, ratio(data.count - data.previousCount, data.previousCount), "分母为上周期报告数；含命中场景和结果前阻断，排除未完成、测试和作废；重试去重"],
      ["存在血细胞减少（份）", data.cytopenia, data.count, ratio(data.cytopenia, data.count), "分母为筛查报告数"],
      ["持续性血细胞减少（份）", data.persistent, data.durationKnown, ratio(data.persistent, data.durationKnown), "分母为持续时间已知的异常报告数"],
      ["异常报告持续时间已知（份）", data.durationKnown, data.cytopenia, ratio(data.durationKnown, data.cytopenia), "分母为存在血细胞减少的报告数"],
      ["异常报告持续时间未知（份）", data.unknownDuration, null, null, "存在血细胞减少数减去持续时间已知数；分母为零时占比留空"],
    ] },
    { name: "筛查趋势", rows: [
      ["时间桶开始日（北京时间）", "时间桶结束日（北京时间）", "筛查报告数（份）"],
      ...data.trendBuckets.map(({ start, end, count }) => [start, end, count]),
    ] },
    { name: "异常指标构成", rows: [
      ["异常指标", "报告数（份）", "存在血细胞减少的报告数（份）", "占比", "说明（同一报告可重复计入）"],
      ...ABNORMAL_INDICATORS.map(([name, note], index) => {
        const count = data.abnormalCounts[index]
        return [name, count, data.cytopenia, ratio(count, data.cytopenia), note]
      }),
    ] },
    { name: "场景与阻断", rows: [
      ["分类", "场景编号", "名称", "报告数（份）", "分母（份）", "占比"],
      ...initialResultCombinations.map(({ id, name }, index) => {
        const count = data.combinationCounts[index]
        return ["结果场景", String(id).padStart(2, "0"), name, count, data.matchedCount, ratio(count, data.matchedCount)]
      }),
      ["小计", null, "命中场景", data.matchedCount, null, null],
      ["独立统计", null, "结果前阻断（不属于结果场景）", data.unmatched, null, null],
      ["合计", null, "筛查报告数", data.count, null, null],
    ] },
  ]
}

const DASHBOARD_TEMPLATE = dashboardWorkbook(summarizeDashboard(createDashboardSource("2026-09-07"), { range: "7" }), "近7天")

const shortDate=(value:string)=>value.slice(5)
const bucketLabel=(bucket:TrendBucket)=>bucket.start===bucket.end?shortDate(bucket.start):`${shortDate(bucket.start)}—${shortDate(bucket.end)}`
const bucketAriaLabel=(bucket:TrendBucket)=>`${bucket.start===bucket.end?bucket.start:`${bucket.start} 至 ${bucket.end}`}，${bucket.count}份筛查报告`

function createYAxis(maxValue:number){
  if(maxValue<=0)return {max:4,ticks:[0,1,2,3,4]}
  const rough=maxValue/4
  const magnitude=10**Math.floor(Math.log10(rough))
  const normalized=rough/magnitude
  const factor=normalized<=1?1:normalized<=2?2:normalized<=5?5:10
  const step=Math.max(1,factor*magnitude)
  const max=Math.ceil(maxValue/step)*step
  const ticks=Array.from({length:Math.round(max/step)+1},(_,index)=>index*step)
  return {max,ticks}
}

function Dashboard({ onOpenConfiguration, canExport }: { onOpenConfiguration: () => void; canExport: boolean }) {
  const [exportNotice, setExportNotice] = useState("")
  const [{ today, range, dates, applied }, setSelection] = useState<{
    today: string
    range: DashboardRange
    dates: DateRange
    applied: DashboardFilter
  }>(() => {
    const today = getBeijingDate()
    return { today, range: "30", dates: recentDashboardDates(today, 30), applied: { range: "30" } }
  })

  useEffect(() => {
    let timer: number
    const refreshDay = () => {
      const now = new Date()
      const today = getBeijingDate(now)
      setSelection((current) => current.today === today ? current : {
        ...current, today, applied: applyDashboardFilter(current.applied, current.range, current.dates, today),
      })
      timer = window.setTimeout(refreshDay, millisecondsToNextBeijingDay(now))
    }
    refreshDay()
    return () => window.clearTimeout(timer)
  }, [])

  const setRange = (nextRange: DashboardRange) => {
    setExportNotice("")
    setSelection((current) => ({
      ...current, range: nextRange, applied: applyDashboardFilter(current.applied, nextRange, current.dates, current.today),
    }))
  }
  const setDate = (field: keyof DateRange, value: string) => {
    setExportNotice("")
    setSelection((current) => {
      const nextDates = { ...current.dates, [field]: value }
      return { ...current, dates: nextDates, applied: applyDashboardFilter(current.applied, current.range, nextDates, current.today) }
    })
  }
  const invalidDates = range === "custom" && !isValidDashboardRange(dates, today)
  const source = useMemo(() => createDashboardSource(today), [today])
  const data = useMemo(() => summarizeDashboard(source, applied), [source, applied])
  const { matchedCount, trendBuckets, unknownDuration } = data
  const percent = (value: number, total = data.count) => formatDashboardPercent(value, total)
  const change = data.change === "—" ? data.change : `较前${data.spanDays}天 ${data.change}`
  const rangeLabel = applied.range === "custom" ? `${data.dates.start} 至 ${data.dates.end}` : `近${applied.range}天`
  const yAxis=createYAxis(Math.max(...trendBuckets.map((bucket)=>bucket.count),0))

  function exportAggregates() {
    if (!canExport || invalidDates) return
    try {
      downloadWorkbook(dashboardWorkbook(data, rangeLabel), `数据看板-聚合数据-${data.dates.start}_${data.dates.end}.xlsx`)
      setExportNotice(`已发起 Excel 下载：${data.dates.start} 至 ${data.dates.end} 的聚合数据。`)
    } catch {
      setExportNotice("未能导出聚合数据，请重试。")
    }
  }

  return <div className={styles.stack}>
    <PageHeading title="数据看板" description="按完成时间统计已完成、非测试、非作废的筛查记录；重试按筛查记录去重。导出仅包含聚合数据。">
      <div className={styles.dashboardHeadingActions}>
        <div className={styles.dateFilter}><div>{(["7", "30", "90"] as const).map((value) => <button type="button" key={value} className={range === value ? styles.rangeActive : ""} onClick={() => setRange(value)}>近{value}天</button>)}<button type="button" className={range === "custom" ? styles.rangeActive : ""} onClick={() => setRange("custom")}>自定义</button></div>{range === "custom" ? <span><input type="date" max={today} aria-label="开始日期" aria-invalid={invalidDates} value={dates.start} onChange={(event) => setDate("start", event.target.value)}/><i>至</i><input type="date" max={today} aria-label="结束日期" aria-invalid={invalidDates} value={dates.end} onChange={(event) => setDate("end", event.target.value)}/></span> : null}</div>
        <div className={styles.exportActions}>
          <ExportTemplate title="数据看板导出模板示例" description="示例展示四张工作表。趋势按时间桶汇总，阻断单列，不包含逐次筛查记录。" filename="数据看板-聚合数据-模板示例.xlsx" sheets={DASHBOARD_TEMPLATE} />
          {canExport ? <button type="button" className={styles.primaryButton} disabled={invalidDates} onClick={exportAggregates}><Download size={16} aria-hidden="true" />导出聚合数据</button> : null}
        </div>
      </div>
    </PageHeading>
    {invalidDates ? <div className={styles.dashboardNotice} role="alert">请选择完整日期；开始日期不得晚于结束日期，结束日期不得晚于 {today}，统计跨度不得超过 90 天。当前继续展示 {data.dates.start} 至 {data.dates.end}，修正日期后才可导出。</div> : null}
    <div className={styles.dashboardNotice}>统计区间：{data.dates.start} 至 {data.dates.end}。北京时间自然日，起止日均包含；使用各记录生成时的配置版本。</div>
    {exportNotice ? <div className={styles.dashboardNotice} role="status">{exportNotice}</div> : null}
    <section className={styles.metricGrid}>{[["筛查报告数", data.count.toLocaleString(), change], ["存在血细胞减少", data.cytopenia.toLocaleString(), `占筛查报告 ${percent(data.cytopenia)}`], ["持续性血细胞减少", data.persistent.toLocaleString(), `占持续时间已知的异常报告 ${percent(data.persistent, data.durationKnown)}`], ["异常报告持续时间已知", data.durationKnown.toLocaleString(), `占异常报告 ${percent(data.durationKnown,data.cytopenia)} · 未知 ${unknownDuration}`]].map(([label, value, note]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
    <section className={styles.dashboardGrid}>
      <article className={styles.panel}><div className={styles.panelTitle}><h2>筛查报告趋势</h2><span>{rangeLabel}</span></div><div className={styles.chartScroll}><div className={styles.chartFrame} style={{minWidth:applied.range==="90"?920:640}}><div className={styles.yAxisTitle}>筛查报告数（份）</div><div className={styles.chartBody}><div className={styles.yAxis}>{[...yAxis.ticks].reverse().map((tick)=><span key={tick}>{tick}</span>)}</div><div className={styles.chartPlot}><div className={styles.chartGrid}>{[...yAxis.ticks].reverse().map((tick)=><i key={tick}/>)}</div><div className={styles.chartBars}>{trendBuckets.map((bucket)=><div className={styles.chartBarColumn} key={`${bucket.start}-${bucket.end}`}><span className={styles.chartValue}>{bucket.count}</span><button type="button" className={styles.chartBar} style={{height:`${bucket.count/yAxis.max*100}%`}} aria-label={bucketAriaLabel(bucket)}><span className={styles.chartTooltip}>{bucketAriaLabel(bucket)}</span></button></div>)}</div></div></div><div className={styles.chartXAxis} style={{gridTemplateColumns:`repeat(${trendBuckets.length},minmax(58px,1fr))`}}>{trendBuckets.map((bucket)=><span key={`${bucket.start}-${bucket.end}`}>{bucketLabel(bucket)}</span>)}</div><div className={styles.xAxisTitle}>完成日期（北京时间）</div></div></div><p className={styles.dashboardCaption}>每根柱为一个连续时间桶；各桶合计 {trendBuckets.reduce((sum,bucket)=>sum+bucket.count,0).toLocaleString()} 份，与筛查报告数一致。</p></article>
      <article className={styles.panel}><div className={styles.panelTitle}><h2>异常指标构成</h2><span>分母为存在血细胞减少的报告；同一报告可重复计入</span></div><div className={styles.indicatorBreakdown}>{ABNORMAL_INDICATORS.map(([name, note], index) => {const share=percent(data.abnormalCounts[index], data.cytopenia);return <div key={name}><span><strong>{name}</strong><small>{note}</small></span><b>{share}</b><i><em style={{ width: data.cytopenia ? share : "0%" }}/></i></div>})}</div></article>
      <article className={`${styles.panel} ${styles.widePanel}`}><div className={styles.panelTitle}><h2>结果场景分布</h2><span>分母为命中12个场景的记录 · {rangeLabel}</span></div><div className={styles.combinationDistribution}>{initialResultCombinations.map((combination,index)=>{const count=data.combinationCounts[index]??0;return <div key={combination.id}><b>{String(combination.id).padStart(2,"0")}</b><span><strong>{combination.name}</strong><i><em style={{width:matchedCount?`${count/matchedCount*100}%`:"0%"}}/></i></span><small>{count.toLocaleString()} · {percent(count,matchedCount)}</small></div>})}</div><div className={styles.unmatchedNotice}>命中场景 {matchedCount.toLocaleString()} 份；结果前阻断 {data.unmatched.toLocaleString()} 份；合计 {data.count} 份。阻断记录不作为第13个结果场景。</div><button type="button" className={styles.panelLink} onClick={onOpenConfiguration}>查看结果场景配置 <ChevronRight size={14}/></button></article>
    </section>
  </div>
}

function Pathway({ guides, notify }: { guides:Guide[]; notify:(message:string)=>void }) {
  const [groups,setGroups]=useState(initialPathGroups)
  const [editingId,setEditingId]=useState<number|null>(null)
  const [guideId,setGuideId]=useState(1)
  const [pickerOpen,setPickerOpen]=useState(false)
  const selected=groups.find((group)=>group.id===editingId)??null
  const linkedGuide=guides.find((guide)=>guide.id===guideId)
  const updateGroup=(patch:Partial<PathGroup>)=>selected&&setGroups((current)=>current.map((group)=>group.id===selected.id?{...group,...patch}:group))
  const updateItem=(index:number,value:string)=>selected&&updateGroup({items:selected.items.map((item,itemIndex)=>itemIndex===index?value:item)})
  const moveItem=(index:number,direction:-1|1)=>{
    if(!selected)return
    const target=index+direction
    if(target<0||target>=selected.items.length)return
    const items=[...selected.items]
    ;[items[index],items[target]]=[items[target],items[index]]
    updateGroup({items})
  }
  return <div className={styles.stack}><PageHeading title="诊疗路径管理" description="集中维护诊疗路径内容，各结果场景可配置是否展示入口。"><button type="button" className={styles.primaryButton} onClick={()=>notify("诊疗路径已保存")}><Save size={16}/>保存</button></PageHeading><section className={styles.pathTop}><div><span>路径名称</span><strong>MDS 诊疗路径</strong></div><div className={styles.linkedGuide}><span>引用指南</span>{linkedGuide?<strong>{linkedGuide.title.replace(/\.[^.]+$/,"")}（{linkedGuide.year}）</strong>:<strong>暂未关联指南</strong>}<button type="button" onClick={()=>setPickerOpen(true)}>{linkedGuide?"更换指南":"选择指南"}</button></div></section><section className={styles.pathCards}>{groups.map((group)=><article key={group.id}><div className={styles.pathCardHead}><b>{group.id}</b><span><strong>{group.title}</strong><small>{group.rule} · {group.items.length}条标准</small></span><button type="button" onClick={()=>setEditingId(group.id)}><Pencil size={14}/>管理内容</button></div><div className={styles.pathCardItems}>{group.items.slice(0,2).map((item,index)=><p key={index}><span>{String(index+1).padStart(2,"0")}</span>{item}</p>)}{group.items.length>2?<small>另有 {group.items.length-2} 条标准</small>:null}</div></article>)}</section>{selected?<div className={styles.modalBackdrop} role="presentation" onMouseDown={()=>setEditingId(null)}><section className={`${styles.modal} ${styles.pathModal}`} role="dialog" aria-modal="true" aria-labelledby="path-editor-title" onMouseDown={(event)=>event.stopPropagation()}><div className={styles.modalHeader}><div><span>路径分组 {selected.id}</span><h2 id="path-editor-title">{selected.title}</h2></div><button type="button" aria-label="关闭" onClick={()=>setEditingId(null)}><X size={18}/></button></div><div className={styles.modalBody}><div className={styles.twoColumns}><label>分组名称<input maxLength={30} value={selected.title} onChange={(event)=>updateGroup({title:event.target.value})}/></label><label>满足关系<select value={selected.rule} onChange={(event)=>updateGroup({rule:event.target.value})}><option>全部满足</option><option>至少满足一条</option><option>至少满足两条</option></select></label></div><div className={styles.criteriaHeader}><span>标准条目</span><button type="button" onClick={()=>updateGroup({items:[...selected.items,"新增参考标准"]})}><Plus size={14}/>添加条目</button></div><div className={styles.criteriaList}>{selected.items.map((item,index)=><div key={index}><b>{String(index+1).padStart(2,"0")}</b><textarea maxLength={500} aria-label={`${selected.title}条目${index+1}`} value={item} onChange={(event)=>updateItem(index,event.target.value)}/><div className={styles.criteriaActions}><button type="button" aria-label={`上移条目${index+1}`} disabled={index===0} onClick={()=>moveItem(index,-1)}><ArrowUp size={14}/></button><button type="button" aria-label={`下移条目${index+1}`} disabled={index===selected.items.length-1} onClick={()=>moveItem(index,1)}><ArrowDown size={14}/></button><button type="button" aria-label={`删除条目${index+1}`} onClick={()=>{if(!window.confirm(`确认删除“${selected.title}”的第${index+1}条标准吗？`))return;updateGroup({items:selected.items.filter((_,itemIndex)=>itemIndex!==index)})}}><Trash2 size={14}/></button></div></div>)}</div></div><div className={styles.modalFooter}><button type="button" className={styles.primaryButton} onClick={()=>{setEditingId(null);notify("路径分组已保存")}}>完成</button></div></section></div>:null}{pickerOpen?<GuidePicker title="选择诊疗路径引用指南" guides={guides} selectedIds={linkedGuide?[linkedGuide.id]:[]} multiple={false} onConfirm={(ids)=>{if(ids[0])setGuideId(ids[0]);setPickerOpen(false)}} onClose={()=>setPickerOpen(false)}/>:null}</div>
}

function Guides({ guides, setGuides, notify }: { guides:Guide[]; setGuides:React.Dispatch<React.SetStateAction<Guide[]>>; notify:(message:string)=>void }) {
  const fileInputRef=useRef<HTMLInputElement>(null)
  const uploadFiles=(files:FileList|null)=>{
    if(!files?.length)return
    const next=Array.from(files).map((file,index)=>({id:Math.max(0,...guides.map((guide)=>guide.id))+index+1,title:file.name,year:"2026",citation:"",size:file.size>1024*1024?`${(file.size/1024/1024).toFixed(1)} MB`:`${Math.max(1,Math.round(file.size/1024))} KB`}))
    setGuides((current)=>[...current,...next])
    notify(`已上传${next.length}份资料`)
  }
  const update=(id:number,patch:Partial<Guide>)=>setGuides((current)=>current.map((guide)=>guide.id===id?{...guide,...patch}:guide))
  return <div className={styles.stack}><PageHeading title="指南管理" description="上传指南文件，并维护年份与引用格式。"><input ref={fileInputRef} className={styles.visuallyHidden} type="file" name="guide-files" accept=".pdf,.doc,.docx" multiple onChange={(event)=>{uploadFiles(event.target.files);event.target.value=""}}/><button type="button" className={styles.primaryButton} onClick={()=>fileInputRef.current?.click()}><Upload size={16}/>上传文件</button></PageHeading><section className={styles.guideTable}><div className={styles.guideTableHead}><span>文件</span><span>年份</span><span>引用格式</span><span>操作</span></div>{guides.map((guide)=><article key={guide.id}><div className={styles.guideFile}><FileText size={18}/><span><strong>{guide.title}</strong><small>{guide.size}</small></span></div><input aria-label={`${guide.title}年份`} inputMode="numeric" maxLength={4} value={guide.year} onChange={(event)=>update(guide.id,{year:event.target.value})}/><textarea maxLength={1000} aria-label={`${guide.title}引用格式`} value={guide.citation} placeholder="填写完整引用格式" onChange={(event)=>update(guide.id,{citation:event.target.value})}/><button type="button" aria-label={`删除${guide.title}`} onClick={()=>{if(guide.id===1){notify("该资料正在被结果内容或诊疗路径引用，请先解除引用");return}if(!window.confirm(`确认删除资料“${guide.title}”吗？`))return;setGuides((current)=>current.filter((item)=>item.id!==guide.id));notify("资料已删除")}}><Trash2 size={15}/></button></article>)}{guides.length===0?<div className={styles.guideEmpty}><Upload size={20}/><span>暂无指南文件</span><button type="button" onClick={()=>fileInputRef.current?.click()}>上传第一份资料</button></div>:null}</section></div>
}

export default function AdminPage() {
  const [operatorId, setOperatorId] = useState<number | null>(null)
  const [section, setSection] = useState<AdminSection>("dashboard")
  const [configurationStep, setConfigurationStep] = useState<ConfigStep>("basic")
  const [mobileNav, setMobileNav] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [guides, setGuides] = useState(initialGuides)
  const [roles, setRoles] = useState(initialAdminRoles)
  const [users, setUsers] = useState(initialAdminUsers)
  const toastTimer = useRef<number | null>(null)

  useEffect(() => () => { if (toastTimer.current !== null) window.clearTimeout(toastTimer.current) }, [])
  const notify = (message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(null), 2300)
  }
  const login = (email: string) => {
    const operator = users.find(user => user.email.toLowerCase() === email) ?? (email === "admin@example.com" ? users.find(user => user.id === 1) : undefined)
    const role = roles.find(candidate => candidate.id === operator?.roleId)
    if (!operator?.enabled || !role?.enabled) return "账号未启用或没有后台查看权限，请使用演示账号"
    const firstSection = navItems.find(item => role.permissions[item.id] !== "none")
    if (!firstSection) return "账号未启用或没有后台查看权限，请使用演示账号"
    setOperatorId(operator.id)
    setSection(firstSection.id)
    setMobileNav(false)
    return null
  }

  const operator = users.find(user => user.id === operatorId && user.enabled)
  const role = roles.find(candidate => candidate.id === operator?.roleId && candidate.enabled)
  if (!operator || !role) return <AdminLogin onLogin={login}/>

  const hasAccess = (item: AdminSection) => role.permissions[item] !== "none"
  const visibleNav = navItems.filter(item => hasAccess(item.id))
  const currentNav = visibleNav.find(item => item.id === section) ?? visibleNav[0]
  if (!currentNav) return <AdminLogin onLogin={login}/>

  const openResultConfiguration = () => {
    if (!hasAccess("configuration")) {
      notify("没有页面配置查看权限")
      return
    }
    setConfigurationStep("results")
    setSection("configuration")
  }

  return <div className={styles.adminShell}>
    <aside className={`${styles.sidebar} ${mobileNav ? styles.sidebarOpen : ""}`}>
      <div className={styles.brand}><div className={styles.brandMark}><span/><span/><span/></div><div><strong>CBC-MDS Console</strong><small>辅助筛查配置中心</small></div></div>
      <nav className={styles.nav} aria-label="管理后台导航">
        {visibleNav.map(item => {
          const Icon = item.icon
          return <button type="button" key={item.id} className={currentNav.id === item.id ? styles.navActive : ""} onClick={() => { setSection(item.id); setMobileNav(false) }}><Icon size={18}/><span>{item.label}</span>{currentNav.id === item.id ? <i/> : null}</button>
        })}
      </nav>
      <div className={styles.sidebarFoot}><div className={styles.profile}><span>医</span><div><strong>{role.name}</strong><small>{operator.name} · 演示身份</small></div></div></div>
    </aside>
    <div className={styles.mainArea}>
      <header className={styles.topbar}>
        <div className={styles.breadcrumb}><button type="button" className={styles.mobileMenu} onClick={() => setMobileNav(value => !value)} aria-label="打开导航"><Menu size={20}/></button><span>管理后台</span><ChevronRight size={14}/><strong>{currentNav.label}</strong></div>
        <div className={styles.topStatus}><span><i/>演示数据</span><button type="button" aria-label="数据口径说明" onClick={() => notify("看板按匿名日汇总统计已完成、非测试、非作废的筛查报告")}><CircleAlert size={17}/></button><button type="button" aria-label="退出后台" onClick={() => { setOperatorId(null); setToast(null) }}><LogOut size={17}/></button></div>
      </header>
      <main className={styles.content}>
        {hasAccess("dashboard") ? <div hidden={currentNav.id !== "dashboard"}><Dashboard onOpenConfiguration={openResultConfiguration} canExport={canRoleExportDashboard(role)}/></div> : null}
        {hasAccess("configuration") ? <div hidden={currentNav.id !== "configuration"}><ConfigurationWizard guides={guides} notify={notify} step={configurationStep} setStep={setConfigurationStep}/></div> : null}
        {hasAccess("pathway") ? <div hidden={currentNav.id !== "pathway"}><Pathway guides={guides} notify={notify}/></div> : null}
        {hasAccess("guides") ? <div hidden={currentNav.id !== "guides"}><Guides guides={guides} setGuides={setGuides} notify={notify}/></div> : null}
        {currentNav.id === "doctors" ? <DoctorsManagement canExport={canRoleExportDoctors(role)}/> : null}
        {currentNav.id === "compliance" ? <ComplianceManagement canExport={canRoleExportCompliance(role)} actor={operator.email}/> : null}
        {hasAccess("users") ? <div hidden={currentNav.id !== "users"}><UserManagement users={users} setUsers={setUsers} roles={roles} notify={notify}/></div> : null}
        {hasAccess("roles") ? <div hidden={currentNav.id !== "roles"}><RoleManagement roles={roles} setRoles={setRoles} users={users} notify={notify}/></div> : null}
      </main>
    </div>
    {toast ? <div className={styles.toast} role="status" aria-live="polite"><Check size={16}/>{toast}</div> : null}
  </div>
}
