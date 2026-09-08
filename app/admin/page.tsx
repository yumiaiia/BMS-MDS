"use client"

import {
  Check,
  ChevronRight,
  CircleAlert,
  FileText,
  LayoutDashboard,
  Library,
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
import { useEffect, useRef, useState } from "react"
import { INITIAL_RESULT_COMBINATIONS, type ResultCombination } from "@/lib/result-content"
import styles from "./admin.module.css"
import { AdminLogin } from "./components/admin-login"
import { ConfigurationWizard, type ConfigStep } from "./components/configuration-wizard"
import { GuidePicker, type Guide } from "./components/guide-picker"
import { RoleManagement, initialAdminRoles } from "./components/role-management"
import { UserManagement, initialAdminUsers } from "./components/user-management"

type Section = "dashboard" | "configuration" | "pathway" | "guides" | "users" | "roles"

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

const DASHBOARD_DATA = {
  "7": {
    count: 280,
    cytopenia: 175,
    durationKnown: 150,
    persistent: 96,
    change: "较前7天 +8.1%",
    trend: [36, 42, 39, 44, 35, 41, 43],
    combinationCounts: [30,28,8,25,16,22,20,18,17,35,30,25],
    unmatched: 6,
    abnormal: [["HGB降低", 100, "血红蛋白低于检验参考性别阈值"], ["ANC降低", 70, "中性粒细胞绝对计数低于阈值"], ["PLT降低", 60, "血小板计数低于阈值"], ["两系及以上减少", 47, "HGB、ANC、PLT中至少两项降低"]],
  },
  "30": {
    count: 1200,
    cytopenia: 750,
    durationKnown: 650,
    persistent: 416,
    change: "较前30天 +12.8%",
    trend: [180, 205, 195, 220, 210, 190],
    combinationCounts: [130,125,37,118,75,105,98,90,85,120,105,92],
    unmatched: 20,
    abnormal: [["HGB降低", 450, "血红蛋白低于检验参考性别阈值"], ["ANC降低", 350, "中性粒细胞绝对计数低于阈值"], ["PLT降低", 300, "血小板计数低于阈值"], ["两系及以上减少", 203, "HGB、ANC、PLT中至少两项降低"]],
  },
  "90": {
    count: 3600,
    cytopenia: 2250,
    durationKnown: 1960,
    persistent: 1240,
    change: "较前90天 +21.4%",
    trend: [270, 285, 260, 300, 275, 290, 280, 265, 295, 310, 270, 250, 250],
    combinationCounts: [390,370,110,350,220,315,300,285,270,350,315,275],
    unmatched: 50,
    abnormal: [["HGB降低", 1350, "血红蛋白低于检验参考性别阈值"], ["ANC降低", 900, "中性粒细胞绝对计数低于阈值"], ["PLT降低", 750, "血小板计数低于阈值"], ["两系及以上减少", 610, "HGB、ANC、PLT中至少两项降低"]],
  },
  custom: {
    count: 900,
    cytopenia: 560,
    durationKnown: 492,
    persistent: 312,
    change: "所选时间范围",
    trend: [140, 155, 145, 160, 150, 150],
    combinationCounts: [95,92,28,88,56,80,76,70,65,90,75,65],
    unmatched: 20,
    abnormal: [["HGB降低", 340, "血红蛋白低于检验参考性别阈值"], ["ANC降低", 225, "中性粒细胞绝对计数低于阈值"], ["PLT降低", 190, "血小板计数低于阈值"], ["两系及以上减少", 151, "HGB、ANC、PLT中至少两项降低"]],
  },
} as const

const DASHBOARD_END_DATE = "2026-09-07"
type DateRange = { start:string; end:string }
type TrendBucket = { start:string; end:string; count:number }

const parseDateValue=(value:string)=>new Date(`${value}T00:00:00Z`)
const formatDateValue=(date:Date)=>date.toISOString().slice(0,10)
const addDays=(value:string,days:number)=>{const date=parseDateValue(value);date.setUTCDate(date.getUTCDate()+days);return formatDateValue(date)}
const inclusiveDays=(start:string,end:string)=>Math.floor((parseDateValue(end).getTime()-parseDateValue(start).getTime())/86_400_000)+1
const shortDate=(value:string)=>value.slice(5)
const bucketLabel=(bucket:TrendBucket)=>bucket.start===bucket.end?shortDate(bucket.start):`${shortDate(bucket.start)}—${shortDate(bucket.end)}`
const bucketAriaLabel=(bucket:TrendBucket)=>`${bucket.start===bucket.end?bucket.start:`${bucket.start} 至 ${bucket.end}`}，${bucket.count}份筛查报告`

function distributeCounts(total:number,count:number){
  const base=Math.floor(total/count)
  const remainder=total%count
  return Array.from({length:count},(_,index)=>base+(index<remainder?1:0))
}

function createTrendBuckets(range:"7"|"30"|"90"|"custom",dates:DateRange,trend:readonly number[],total:number){
  const end=range==="custom"?dates.end:DASHBOARD_END_DATE
  const start=range==="custom"?dates.start:addDays(end,-(Number(range)-1))
  const days=inclusiveDays(start,end)
  const lengths=range==="7"?Array(7).fill(1):range==="30"?Array(6).fill(5):range==="90"?[6,...Array(12).fill(7)]:(()=>{const count=Math.min(days,7);const base=Math.floor(days/count);const remainder=days%count;return Array.from({length:count},(_,index)=>base+(index<remainder?1:0))})()
  const counts=range==="custom"?distributeCounts(total,lengths.length):[...trend]
  let cursor=start
  return lengths.map((length,index)=>{
    const bucket={start:cursor,end:addDays(cursor,length-1),count:counts[index]??0}
    cursor=addDays(bucket.end,1)
    return bucket
  })
}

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

function Dashboard({ onOpenConfiguration }: { onOpenConfiguration: () => void }) {
  const [range, setRange] = useState<"7" | "30" | "90" | "custom">("30")
  const [dates, setDates] = useState<DateRange>({ start: "2026-08-09", end: DASHBOARD_END_DATE })
  const [validDates, setValidDates] = useState<DateRange>(dates)
  const data = DASHBOARD_DATA[range]
  const spanDays = dates.start && dates.end ? inclusiveDays(dates.start,dates.end) : 0
  const invalidDates = range === "custom" && (!dates.start || !dates.end || dates.start > dates.end || dates.end > DASHBOARD_END_DATE || spanDays > 90)
  useEffect(()=>{if(range==="custom"&&!invalidDates)setValidDates(dates)},[range,invalidDates,dates.start,dates.end])
  const displayDates=range==="custom"&&invalidDates?validDates:dates
  const percent = (value: number, total: number = data.count) => total === 0 ? "—" : `${(value / total * 100).toFixed(1)}%`
  const rangeLabel = range === "custom" ? invalidDates ? `${validDates.start} 至 ${validDates.end}` : `${dates.start} 至 ${dates.end}` : `近${range}天`
  const trendBuckets=createTrendBuckets(range,displayDates,data.trend,data.count)
  const yAxis=createYAxis(Math.max(...trendBuckets.map((bucket)=>bucket.count),0))
  const unknownDuration = data.cytopenia - data.durationKnown
  const matchedCount=data.combinationCounts.reduce((sum,value)=>sum+value,0)

  return <div className={styles.stack}>
    <PageHeading title="数据看板" description="按完成时间统计已完成、非测试、非作废的筛查记录；重试按筛查记录去重。">
      <div className={styles.dateFilter}><div>{(["7", "30", "90"] as const).map((value) => <button type="button" key={value} className={range === value ? styles.rangeActive : ""} onClick={() => setRange(value)}>近{value}天</button>)}<button type="button" className={range === "custom" ? styles.rangeActive : ""} onClick={() => setRange("custom")}>自定义</button></div>{range === "custom" ? <span><input type="date" max={DASHBOARD_END_DATE} aria-label="开始日期" value={dates.start} onChange={(event) => setDates((current) => ({ ...current, start: event.target.value }))}/><i>至</i><input type="date" max={DASHBOARD_END_DATE} aria-label="结束日期" value={dates.end} onChange={(event) => setDates((current) => ({ ...current, end: event.target.value }))}/></span> : null}</div>
    </PageHeading>
    {invalidDates ? <div className={styles.dashboardNotice}>开始日期不得晚于结束日期，结束日期不得晚于 {DASHBOARD_END_DATE}，统计跨度不得超过 90 天；当前继续展示上一次有效区间。</div> : null}
    <div className={styles.dashboardNotice}>北京时间自然日，起止日均包含；当前区间使用各记录生成时的配置版本。</div>
    <section className={styles.metricGrid}>{[["筛查报告数", data.count.toLocaleString(), data.change], ["存在血细胞减少", data.cytopenia.toLocaleString(), `占筛查报告 ${percent(data.cytopenia)}`], ["持续性血细胞减少", data.persistent.toLocaleString(), `占持续时间已知的异常报告 ${percent(data.persistent, data.durationKnown)}`], ["异常报告持续时间已知", data.durationKnown.toLocaleString(), `占异常报告 ${percent(data.durationKnown,data.cytopenia)} · 未知 ${unknownDuration}`]].map(([label, value, note]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
    <section className={styles.dashboardGrid}>
      <article className={styles.panel}><div className={styles.panelTitle}><h2>筛查报告趋势</h2><span>{rangeLabel}</span></div><div className={styles.chartScroll}><div className={styles.chartFrame} style={{minWidth:range==="90"?920:640}}><div className={styles.yAxisTitle}>筛查报告数（份）</div><div className={styles.chartBody}><div className={styles.yAxis}>{[...yAxis.ticks].reverse().map((tick)=><span key={tick}>{tick}</span>)}</div><div className={styles.chartPlot}><div className={styles.chartGrid}>{[...yAxis.ticks].reverse().map((tick)=><i key={tick}/>)}</div><div className={styles.chartBars}>{trendBuckets.map((bucket)=><div className={styles.chartBarColumn} key={`${bucket.start}-${bucket.end}`}><span className={styles.chartValue}>{bucket.count}</span><button type="button" className={styles.chartBar} style={{height:`${bucket.count/yAxis.max*100}%`}} aria-label={bucketAriaLabel(bucket)}><span className={styles.chartTooltip}>{bucketAriaLabel(bucket)}</span></button></div>)}</div></div></div><div className={styles.chartXAxis} style={{gridTemplateColumns:`repeat(${trendBuckets.length},minmax(58px,1fr))`}}>{trendBuckets.map((bucket)=><span key={`${bucket.start}-${bucket.end}`}>{bucketLabel(bucket)}</span>)}</div><div className={styles.xAxisTitle}>完成日期（北京时间）</div></div></div><p className={styles.dashboardCaption}>每根柱为一个连续时间桶；各桶合计 {trendBuckets.reduce((sum,bucket)=>sum+bucket.count,0).toLocaleString()} 份，与筛查报告数一致。</p></article>
      <article className={styles.panel}><div className={styles.panelTitle}><h2>异常指标构成</h2><span>分母为存在血细胞减少的报告；同一报告可重复计入</span></div><div className={styles.indicatorBreakdown}>{data.abnormal.map(([name, value, note]) => <div key={name}><span><strong>{name}</strong><small>{note}</small></span><b>{percent(value, data.cytopenia)}</b><i><em style={{ width: percent(value, data.cytopenia) }}/></i></div>)}</div></article>
      <article className={`${styles.panel} ${styles.widePanel}`}><div className={styles.panelTitle}><h2>结果场景分布</h2><span>分母为命中12个场景的记录 · {rangeLabel}</span></div><div className={styles.combinationDistribution}>{initialResultCombinations.map((combination,index)=>{const count=data.combinationCounts[index]??0;return <div key={combination.id}><b>{String(combination.id).padStart(2,"0")}</b><span><strong>{combination.name}</strong><i><em style={{width:matchedCount?`${count/matchedCount*100}%`:"0%"}}/></i></span><small>{count.toLocaleString()} · {percent(count,matchedCount)}</small></div>})}</div><div className={styles.unmatchedNotice}>命中场景 {matchedCount.toLocaleString()} 份；结果前阻断 {data.unmatched.toLocaleString()} 份；合计 {matchedCount+data.unmatched} 份。阻断记录不作为第13个结果场景。</div><button type="button" className={styles.panelLink} onClick={onOpenConfiguration}>查看结果场景配置 <ChevronRight size={14}/></button></article>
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

export default function AdminPage(){
  const [loggedIn,setLoggedIn]=useState(false)
  const [section,setSection]=useState<Section>("dashboard")
  const [configurationStep,setConfigurationStep]=useState<ConfigStep>("basic")
  const [mobileNav,setMobileNav]=useState(false)
  const [toast,setToast]=useState<string|null>(null)
  const [guides,setGuides]=useState(initialGuides)
  const [roles,setRoles]=useState(initialAdminRoles)
  const [users,setUsers]=useState(initialAdminUsers)
  const toastTimer=useRef<number|null>(null)
  useEffect(()=>()=>{if(toastTimer.current!==null)window.clearTimeout(toastTimer.current)},[])
  const notify=(message:string)=>{if(toastTimer.current!==null)window.clearTimeout(toastTimer.current);setToast(message);toastTimer.current=window.setTimeout(()=>setToast(null),2300)}
  const openResultConfiguration=()=>{setConfigurationStep("results");setSection("configuration")}
  if(!loggedIn)return <AdminLogin onLogin={()=>setLoggedIn(true)}/>
  const currentNav=navItems.find((item)=>item.id===section)??navItems[0]
  return <div className={styles.adminShell}><aside className={`${styles.sidebar} ${mobileNav?styles.sidebarOpen:""}`}><div className={styles.brand}><div className={styles.brandMark}><span/><span/><span/></div><div><strong>CBC-MDS Console</strong><small>辅助筛查配置中心</small></div></div><nav className={styles.nav} aria-label="管理后台导航">{navItems.map((item)=>{const Icon=item.icon;return <button type="button" key={item.id} className={section===item.id?styles.navActive:""} onClick={()=>{setSection(item.id);setMobileNav(false)}}><Icon size={18}/><span>{item.label}</span>{section===item.id?<i/>:null}</button>})}</nav><div className={styles.sidebarFoot}><div className={styles.profile}><span>医</span><div><strong>超级管理员</strong><small>全部后台权限</small></div></div></div></aside><div className={styles.mainArea}><header className={styles.topbar}><div className={styles.breadcrumb}><button type="button" className={styles.mobileMenu} onClick={()=>setMobileNav((value)=>!value)} aria-label="打开导航"><Menu size={20}/></button><span>管理后台</span><ChevronRight size={14}/><strong>{currentNav.label}</strong></div><div className={styles.topStatus}><span><i/>演示数据</span><button type="button" aria-label="数据口径说明" onClick={()=>notify("看板按已完成、非测试、非作废的筛查记录统计")}><CircleAlert size={17}/></button></div></header><main className={styles.content}><div hidden={section!=="dashboard"}><Dashboard onOpenConfiguration={openResultConfiguration}/></div><div hidden={section!=="configuration"}><ConfigurationWizard guides={guides} notify={notify} step={configurationStep} setStep={setConfigurationStep}/></div><div hidden={section!=="pathway"}><Pathway guides={guides} notify={notify}/></div><div hidden={section!=="guides"}><Guides guides={guides} setGuides={setGuides} notify={notify}/></div><div hidden={section!=="users"}><UserManagement users={users} setUsers={setUsers} roles={roles} notify={notify}/></div><div hidden={section!=="roles"}><RoleManagement roles={roles} setRoles={setRoles} users={users} notify={notify}/></div></main></div>{toast?<div className={styles.toast} role="status" aria-live="polite"><Check size={16}/>{toast}</div>:null}</div>
}
