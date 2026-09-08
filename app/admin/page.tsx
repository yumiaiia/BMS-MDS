"use client"

import {
  BookOpenText,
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
  Search,
  Save,
  Settings2,
  Stethoscope,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import {
  DEFAULT_SCREENING_VALUES,
  SCENARIOS,
  type ComparisonOperator,
  type MatchState,
} from "@/lib/screening-rules"
import {
  INITIAL_RESULT_COMBINATIONS,
  type ResultCombination,
  type ResultEvidence,
} from "@/lib/result-content"
import styles from "./admin.module.css"
import { AdminLogin } from "./components/admin-login"
import { RoleManagement, initialAdminRoles } from "./components/role-management"
import { UserManagement, initialAdminUsers } from "./components/user-management"

type Section = "dashboard" | "assessment" | "content" | "pathway" | "guides" | "users" | "roles"
type ContentTab = "combinations" | "common"

type AssessmentConfig = {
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

type Guide = {
  id: number
  title: string
  year: string
  citation: string
  size: string
}

type PathGroup = {
  id: number
  title: string
  rule: string
  items: string[]
}

const navItems = [
  { id: "dashboard" as const, label: "数据看板", icon: LayoutDashboard },
  { id: "assessment" as const, label: "指标配置", icon: Settings2 },
  { id: "content" as const, label: "结果内容", icon: FileText },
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

const operatorSymbol = (operator: ComparisonOperator) => operator === "lt" ? "＜" : "≤"
const contentVariables = [
  { token: "{duration_threshold}", label: "持续时间阈值", example: "4个月" },
  { token: "{hgb_value}", label: "报告HGB结果", example: "108g/L" },
  { token: "{mcv_value}", label: "报告MCV结果", example: "85.1fL" },
  { token: "{mcv_threshold_source}", label: "MCV阈值来源", example: "固定阈值80fL" },
  { token: "{anc_value}", label: "报告ANC结果", example: "1.2×10⁹/L" },
  { token: "{plt_value}", label: "报告PLT结果", example: "120×10⁹/L" },
  { token: "{treatment_weeks}", label: "治疗疗程", example: "6周" },
  { token: "{treatment_status}", label: "治疗情况", example: "改善有限" },
  { token: "{abnormal_indicators}", label: "异常指标名称", example: "ANC、PLT" },
]
const contentVariableTokens = new Set(contentVariables.map((variable) => variable.token))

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

function Dashboard({ onNavigate }: { onNavigate: (section: Section) => void }) {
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
      <article className={`${styles.panel} ${styles.widePanel}`}><div className={styles.panelTitle}><h2>结果场景分布</h2><span>分母为命中12个场景的记录 · {rangeLabel}</span></div><div className={styles.combinationDistribution}>{initialResultCombinations.map((combination,index)=>{const count=data.combinationCounts[index]??0;return <div key={combination.id}><b>{String(combination.id).padStart(2,"0")}</b><span><strong>{combination.name}</strong><i><em style={{width:matchedCount?`${count/matchedCount*100}%`:"0%"}}/></i></span><small>{count.toLocaleString()} · {percent(count,matchedCount)}</small></div>})}</div><div className={styles.unmatchedNotice}>命中场景 {matchedCount.toLocaleString()} 份；结果前阻断 {data.unmatched.toLocaleString()} 份；合计 {matchedCount+data.unmatched} 份。阻断记录不作为第13个结果场景。</div><button type="button" className={styles.panelLink} onClick={() => onNavigate("content")}>查看结果场景配置 <ChevronRight size={14}/></button></article>
    </section>
  </div>
}

function ThresholdRow({ code, name, value, unit, operator, onValue, onOperator }: { code:string; name:string; value:string; unit:string; operator:ComparisonOperator; onValue:(value:string)=>void; onOperator:(value:ComparisonOperator)=>void }) {
  return <div className={styles.ruleRow}><div className={styles.ruleName}><b>{code}</b><span>{name}</span></div><select value={operator} onChange={(event)=>onOperator(event.target.value as ComparisonOperator)} aria-label={`${code}比较方式`}><option value="lt">小于</option><option value="lte">小于等于</option></select><div className={styles.inputUnit}><input type="number" min="0" step={code==="PLT"?"1":"0.1"} value={value} onChange={(event)=>onValue(event.target.value)} aria-label={`${code}阈值`}/><span>{unit}</span></div></div>
}

function Assessment({ config, setConfig, notify }: { config:AssessmentConfig; setConfig:React.Dispatch<React.SetStateAction<AssessmentConfig>>; notify:(message:string)=>void }) {
  const save = () => {
    const values=[config.maleHgb,config.femaleHgb,config.anc,config.plt,config.duration,config.mcv,config.treatmentWeeks]
    if(values.some((value)=>value.trim()===""||Number(value)<=0)){ notify("请填写有效且大于0的配置值"); return }
    if(!Number.isInteger(Number(config.duration))||!Number.isInteger(Number(config.treatmentWeeks))){ notify("持续月数和治疗周数必须为整数"); return }
    const decimalPlaces=(value:string)=>(value.split(".")[1]??"").length
    if(decimalPlaces(config.maleHgb)>1||decimalPlaces(config.femaleHgb)>1||decimalPlaces(config.plt)>1||decimalPlaces(config.mcv)>1||decimalPlaces(config.anc)>2){ notify("请按各指标允许的小数位填写阈值"); return }
    notify("指标与条件配置已保存并生效")
  }
  const referenceRows=[
    ["血红蛋白（HGB）",`男性${operatorSymbol(config.hgbOperator)}${config.maleHgb}g/L；女性${operatorSymbol(config.hgbOperator)}${config.femaleHgb}g/L`],
    ["中性粒细胞绝对计数（ANC）",`${operatorSymbol(config.ancOperator)}${config.anc}×10⁹/L`],
    ["血小板计数（PLT）",`${operatorSymbol(config.pltOperator)}${config.plt}×10⁹/L`],
    ["血细胞减少持续时间",`持续≥${config.duration}个月`],
    ["平均红细胞体积（MCV）",config.mcvMode==="fixed"?`MCV≥${config.mcv}fL`:"MCV≥报告参考下限"],
    ["B12 / 叶酸 / 铁剂治疗",`经${config.treatmentWeeks}周治疗后贫血未改善`],
  ]
  return <div className={styles.stack}>
    <PageHeading title="指标与条件配置" description="配置判断参数，并预览用户端展示的指南参考区间与条件。"><button type="button" className={styles.primaryButton} onClick={save}><Save size={16}/>保存配置</button></PageHeading>
    <section className={styles.configSection}><div className={styles.sectionHeader}><div><span>01</span><h2>血细胞减少指标</h2></div><p>HGB、ANC、PLT任一降低即视为存在血细胞减少。</p></div><div className={styles.hgbRow}><div className={styles.ruleName}><b>HGB</b><span>血红蛋白</span></div><div className={styles.sexThreshold}><label>男性<div className={styles.inputUnit}><input type="number" name="male-hgb-threshold" min="0" step="0.1" value={config.maleHgb} onChange={(event)=>setConfig((current)=>({...current,maleHgb:event.target.value}))}/><span>g/L</span></div></label><label>女性<div className={styles.inputUnit}><input type="number" name="female-hgb-threshold" min="0" step="0.1" value={config.femaleHgb} onChange={(event)=>setConfig((current)=>({...current,femaleHgb:event.target.value}))}/><span>g/L</span></div></label></div><select value={config.hgbOperator} onChange={(event)=>setConfig((current)=>({...current,hgbOperator:event.target.value as ComparisonOperator}))} aria-label="HGB比较方式"><option value="lt">小于阈值</option><option value="lte">小于等于阈值</option></select></div><ThresholdRow code="ANC" name="中性粒细胞绝对计数" value={config.anc} unit="×10⁹/L" operator={config.ancOperator} onValue={(value)=>setConfig((current)=>({...current,anc:value}))} onOperator={(value)=>setConfig((current)=>({...current,ancOperator:value}))}/><ThresholdRow code="PLT" name="血小板计数" value={config.plt} unit="×10⁹/L" operator={config.pltOperator} onValue={(value)=>setConfig((current)=>({...current,plt:value}))} onOperator={(value)=>setConfig((current)=>({...current,pltOperator:value}))}/></section>
    <section className={styles.configGrid}><article className={styles.configSection}><div className={styles.sectionHeader}><div><span>02</span><h2>持续时间条件</h2></div></div><label className={styles.blockField}>持续性判断阈值<div className={styles.inputUnit}><input type="number" name="duration-threshold" min="1" step="1" value={config.duration} onChange={(event)=>setConfig((current)=>({...current,duration:event.target.value}))}/><span>个月</span></div></label><div className={styles.simpleMapping}><span>≥{config.duration}个月<b>符合</b></span><span>＜{config.duration}个月<b>不符合</b></span><span>不确定<b>未知</b></span></div></article><article className={styles.configSection}><div className={styles.sectionHeader}><div><span>03</span><h2>MCV参考条件</h2></div></div><div className={styles.choiceCards}><button type="button" aria-pressed={config.mcvMode==="fixed"} className={config.mcvMode==="fixed"?styles.choiceActive:""} onClick={()=>setConfig((current)=>({...current,mcvMode:"fixed"}))}><i/><span><strong>固定阈值</strong><small>所有报告采用同一标准</small></span></button><button type="button" aria-pressed={config.mcvMode==="report"} className={config.mcvMode==="report"?styles.choiceActive:""} onClick={()=>setConfig((current)=>({...current,mcvMode:"report"}))}><i/><span><strong>报告参考下限</strong><small>缺失时使用兜底值</small></span></button></div><label className={styles.blockField}>{config.mcvMode==="fixed"?"固定阈值":"缺失兜底值"}<div className={styles.inputUnit}><input type="number" name="mcv-threshold" min="0" step="0.1" value={config.mcv} onChange={(event)=>setConfig((current)=>({...current,mcv:event.target.value}))}/><span>fL</span></div></label></article></section>
    <section className={styles.configSection}><div className={styles.sectionHeader}><div><span>04</span><h2>治疗反应条件</h2></div><p>治疗为选填项；状态映射为固定医学规则，不在后台调整。</p></div><div className={styles.treatmentCondition}><label>疗程<div className={styles.inputUnit}><input type="number" name="treatment-weeks" min="1" step="1" value={config.treatmentWeeks} onChange={(event)=>setConfig((current)=>({...current,treatmentWeeks:event.target.value}))}/><span>周</span></div></label><div><span>固定状态映射</span><strong>改善有限=符合；贫血改善=不符合；未足疗程、未使用、未选择=未知</strong></div></div></section>
    <section className={styles.referencePreview}><div className={styles.sectionHeader}><div><h2>结果页指南参考区间 / 条件预览</h2></div><p>由上方配置自动生成，不需要重复填写。</p></div><div><div className={styles.referencePreviewHead}><span>指标或条件</span><span>用户端展示</span></div>{referenceRows.map(([name,condition])=><div key={name}><strong>{name}</strong><span>{condition}</span></div>)}</div></section>
  </div>
}

function GuidePicker({ title, guides, selectedIds, multiple, onConfirm, onClose }: { title:string; guides:Guide[]; selectedIds:number[]; multiple:boolean; onConfirm:(ids:number[])=>void; onClose:()=>void }) {
  const [draftIds,setDraftIds]=useState(selectedIds)
  const [query,setQuery]=useState("")
  const visible=guides.filter((guide)=>`${guide.title}${guide.year}${guide.citation}`.toLowerCase().includes(query.toLowerCase()))
  const toggle=(id:number)=>setDraftIds((current)=>multiple?(current.includes(id)?current.filter((value)=>value!==id):[...current,id]):[id])
  return <div className={styles.modalBackdrop} role="presentation" onMouseDown={onClose}><section className={`${styles.modal} ${styles.guidePickerModal}`} role="dialog" aria-modal="true" aria-labelledby="guide-picker-title" onMouseDown={(event)=>event.stopPropagation()}><div className={styles.modalHeader}><h2 id="guide-picker-title">{title}</h2><button type="button" aria-label="关闭" onClick={onClose}><X size={18}/></button></div><div className={styles.guidePickerBody}><label className={styles.searchField}><Search size={15}/><input name="guide-search" value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="搜索文件名、年份或引用格式"/></label><div className={styles.guidePickerList}>{visible.map((guide)=><label key={guide.id} className={draftIds.includes(guide.id)?styles.guidePickerSelected:""}><input type={multiple?"checkbox":"radio"} name="guide-selection" checked={draftIds.includes(guide.id)} onChange={()=>toggle(guide.id)}/><FileText size={17}/><span><strong>{guide.title}</strong><small>{guide.year} · {guide.citation||"未填写引用格式"}</small></span></label>)}{visible.length===0?<div className={styles.emptyState}>没有匹配的指南文件</div>:null}</div></div><div className={styles.modalFooter}><span>已选择 {draftIds.length} 项</span><button type="button" className={styles.secondaryButton} onClick={onClose}>取消</button><button type="button" className={styles.primaryButton} disabled={!multiple&&draftIds.length===0} onClick={()=>onConfirm(draftIds)}>确认选择</button></div></section></div>
}

function ResultPageSettings({ config, guides, disclaimer, setDisclaimer, referenceIds, setReferenceIds, notify }: { config:AssessmentConfig; guides:Guide[]; disclaimer:string; setDisclaimer:(value:string)=>void; referenceIds:number[]; setReferenceIds:React.Dispatch<React.SetStateAction<number[]>>; notify:(message:string)=>void }) {
  const [pickerOpen,setPickerOpen]=useState(false)
  const moveReference=(index:number,direction:-1|1)=>setReferenceIds((current)=>{
    const target=index+direction
    if(target<0||target>=current.length)return current
    const next=[...current]
    ;[next[index],next[target]]=[next[target],next[index]]
    return next
  })
  const rows=[
    ["HGB","血红蛋白（HGB）",`男性${operatorSymbol(config.hgbOperator)}${config.maleHgb}g/L；女性${operatorSymbol(config.hgbOperator)}${config.femaleHgb}g/L`],
    ["ANC","中性粒细胞绝对计数（ANC）",`${operatorSymbol(config.ancOperator)}${config.anc}×10⁹/L`],
    ["PLT","血小板计数（PLT）",`${operatorSymbol(config.pltOperator)}${config.plt}×10⁹/L`],
    ["TIME","血细胞减少持续时间",`持续≥${config.duration}个月`],
    ["MCV","平均红细胞体积（MCV）",config.mcvMode==="fixed"?`MCV≥${config.mcv}fL`:"MCV≥报告参考下限"],
    ["MED","B12 / 叶酸 / 铁剂治疗后",`经${config.treatmentWeeks}周治疗后贫血未改善`],
  ]
  const references=referenceIds.map((id)=>guides.find((guide)=>guide.id===id)).filter((guide):guide is Guide=>Boolean(guide))
  return <><section className={styles.contentPanel}><div className={styles.contentForm}><div className={styles.sectionHeader}><div><h2>参考文献与免责声明</h2></div><button type="button" className={styles.secondaryButton} onClick={()=>notify("结果页内容已保存")}><Save size={15}/>保存</button></div><div className={styles.referenceManager}><div className={styles.referenceHeader}><span>结果页参考文献</span><button type="button" onClick={()=>setPickerOpen(true)}><Plus size={14}/>选择参考文献</button></div>{references.length?<div className={styles.referenceList}>{references.map((guide,index)=><div key={guide.id}><b>{index+1}</b><span><strong>{guide.title}（{guide.year}）</strong><small>{guide.citation}</small></span><div className={styles.referenceActions}><button type="button" aria-label={`上移${guide.title}`} disabled={index===0} onClick={()=>moveReference(index,-1)}><ArrowUp size={14}/></button><button type="button" aria-label={`下移${guide.title}`} disabled={index===references.length-1} onClick={()=>moveReference(index,1)}><ArrowDown size={14}/></button><button type="button" aria-label={`移除${guide.title}`} onClick={()=>setReferenceIds((current)=>current.filter((id)=>id!==guide.id))}><X size={15}/></button></div></div>)}</div>:<div className={styles.emptyState}>暂未添加结果页参考文献</div>}</div><label className={styles.blockField}>免责声明<textarea maxLength={1000} value={disclaimer} onChange={(event)=>setDisclaimer(event.target.value)}/></label></div><aside className={styles.resultPreview}><span>用户端预览</span><h3>CBC-MDS 指标对照参考</h3><p>当前报告情况及指南对照参考如下：</p><h4>主要指标对照</h4><div className={styles.previewTable}><div><b>指标</b><b>指南参考区间/条件</b></div>{rows.map(([code,name,rule])=><div key={code}><span>{name}</span><strong>{rule}</strong></div>)}</div><div className={styles.previewResult}>指标对照结果</div><div className={styles.previewReferences}>{references.map((guide,index)=><small key={guide.id}>[{index+1}] {guide.title}（{guide.year}）</small>)}</div><p className={styles.disclaimer}>{disclaimer}</p><button type="button">查看诊疗路径</button></aside></section>{pickerOpen?<GuidePicker title="选择结果页参考文献" guides={guides} selectedIds={referenceIds} multiple onConfirm={(ids)=>{setReferenceIds(ids);setPickerOpen(false)}} onClose={()=>setPickerOpen(false)}/>:null}</>
}

function previewTreatmentStatus(scenarioId:number){
  if([1,4,6,8].includes(scenarioId))return "改善有限"
  if([2,5,7,9].includes(scenarioId))return "贫血改善"
  if(scenarioId===3)return "未使用"
  return "不参与本场景判断"
}

function previewFacts(config:AssessmentConfig,scenarioId:number){
  const scenario=SCENARIOS.find((item)=>item.id===scenarioId)??SCENARIOS[0]
  const hgbThreshold=Number(config.femaleHgb)
  const ancThreshold=Number(config.anc)
  const pltThreshold=Number(config.plt)
  const mcvThreshold=Number(config.mcv)
  const hgb=scenario.route.hgb==="降低"?Math.max(1,hgbThreshold-12):hgbThreshold+8
  const anc=scenario.route.ancPlt==="at_least_one_low"?Math.max(.1,ancThreshold-.6):ancThreshold+.7
  const plt=pltThreshold+30
  const mcv=scenario.route.mcv==="unmatched"?Math.max(1,mcvThreshold-5):mcvThreshold+5
  return {
    hgb:`${Number(hgb.toFixed(1))} g/L`,
    anc:`${Number(anc.toFixed(2))}×10⁹/L`,
    plt:`${Number(plt.toFixed(1))}×10⁹/L`,
    mcv:String(Number(mcv.toFixed(1))),
    abnormalIndicators:scenario.route.ancPlt==="at_least_one_low"?"ANC":scenario.route.hgb==="降低"?"HGB":"无",
  }
}

function applyPreviewVariables(text:string,config:AssessmentConfig,scenarioId:number){
  const facts=previewFacts(config,scenarioId)
  const mcvSource=config.mcvMode==="fixed"?`固定阈值 ${config.mcv} fL`:`报告参考下限，缺失时使用 ${config.mcv} fL`
  return text
    .replaceAll("{duration_threshold}",config.duration)
    .replaceAll("{hgb_value}",facts.hgb)
    .replaceAll("{mcv_value}",facts.mcv)
    .replaceAll("{mcv_threshold_source}",mcvSource)
    .replaceAll("{anc_value}",facts.anc)
    .replaceAll("{plt_value}",facts.plt)
    .replaceAll("{treatment_weeks}",config.treatmentWeeks)
    .replaceAll("{treatment_status}",previewTreatmentStatus(scenarioId))
    .replaceAll("{abnormal_indicators}",facts.abnormalIndicators)
}

const evidenceSymbol = (state: MatchState) => state === "符合" ? "✓" : state === "不符合" ? "×" : "?"

function ResultCombinationEditor({ combinations, setCombinations, config, references, disclaimer, notify }: { combinations:ResultCombination[]; setCombinations:React.Dispatch<React.SetStateAction<ResultCombination[]>>; config:AssessmentConfig; references:Guide[]; disclaimer:string; notify:(message:string)=>void }) {
  const [selectedId,setSelectedId]=useState(1)
  const [view,setView]=useState<"edit"|"preview">("edit")
  const [expandedEvidence,setExpandedEvidence]=useState(0)
  const [variablesOpen,setVariablesOpen]=useState(false)
  const [activeTarget,setActiveTarget]=useState("summary")
  const textRefs=useRef<Record<string,HTMLTextAreaElement|null>>({})
  const current=combinations.find((item)=>item.id===selectedId)??combinations[0]
  const updateCurrent=(patch:Partial<Pick<ResultCombination,"evidence"|"summary"|"showPath">>)=>setCombinations((all)=>all.map((item)=>item.id===current.id?{...item,...patch}:item))
  const updateEvidence=(index:number,patch:Partial<ResultEvidence>)=>updateCurrent({evidence:current.evidence.map((item,itemIndex)=>itemIndex===index?{...item,...patch}:item)})
  const addEvidence=()=>{
    const next=[...current.evidence,{label:"新增指标证据",state:"未知" as MatchState,text:""}]
    updateCurrent({evidence:next})
    setExpandedEvidence(next.length-1)
  }
  const removeEvidence=(index:number)=>{
    if(current.evidence.length===1){notify("每个结果场景至少保留1条指标证据");return}
    if(!window.confirm(`确认删除“${current.evidence[index].label}”证据吗？`))return
    updateCurrent({evidence:current.evidence.filter((_,itemIndex)=>itemIndex!==index)})
    setExpandedEvidence(Math.max(0,index-1))
  }
  const moveEvidence=(index:number,direction:-1|1)=>{
    const target=index+direction
    if(target<0||target>=current.evidence.length)return
    const next=[...current.evidence]
    ;[next[index],next[target]]=[next[target],next[index]]
    updateCurrent({evidence:next})
    setExpandedEvidence(target)
  }
  const saveCurrent=()=>{
    if(!current.summary.trim()){notify("请填写结果总结");return}
    const invalidEvidence=current.evidence.find((item)=>!item.label.trim()||!item.text.trim())
    if(invalidEvidence){notify("请填写完整的证据名称和具体内容");return}
    const content=[current.summary,...current.evidence.map((item)=>item.text)].join("\n")
    const variables=content.match(/\{[^{}]+\}/g)??[]
    if(variables.some((token)=>!contentVariableTokens.has(token))){notify("内容中存在未支持的变量");return}
    notify(`结果场景${current.id}已保存并生效`)
  }
  const insertVariable=(token:string)=>{
    const target=textRefs.current[activeTarget]
    if(activeTarget==="summary"){
      const start=target?.selectionStart??current.summary.length
      const end=target?.selectionEnd??current.summary.length
      updateCurrent({summary:`${current.summary.slice(0,start)}${token}${current.summary.slice(end)}`})
      window.requestAnimationFrame(()=>{const next=textRefs.current.summary;next?.focus();next?.setSelectionRange(start+token.length,start+token.length)})
      return
    }
    const index=Number(activeTarget.replace("evidence-",""))
    const value=current.evidence[index]?.text??""
    const start=target?.selectionStart??value.length
    const end=target?.selectionEnd??value.length
    updateEvidence(index,{text:`${value.slice(0,start)}${token}${value.slice(end)}`})
    window.requestAnimationFrame(()=>{const next=textRefs.current[activeTarget];next?.focus();next?.setSelectionRange(start+token.length,start+token.length)})
  }
  const rows=[
    ["血红蛋白（HGB）",`男性${operatorSymbol(config.hgbOperator)}${config.maleHgb}g/L；女性${operatorSymbol(config.hgbOperator)}${config.femaleHgb}g/L`],
    ["中性粒细胞绝对计数（ANC）",`${operatorSymbol(config.ancOperator)}${config.anc}×10⁹/L`],
    ["血小板计数（PLT）",`${operatorSymbol(config.pltOperator)}${config.plt}×10⁹/L`],
    ["血细胞减少持续时间",`持续≥${config.duration}个月`],
    ["平均红细胞体积（MCV）",config.mcvMode==="fixed"?`MCV≥${config.mcv}fL`:"MCV≥报告参考下限"],
    ["B12 / 叶酸 / 铁剂治疗",`经${config.treatmentWeeks}周治疗后贫血未改善`],
  ]
  const currentRoute=SCENARIOS.find((scenario)=>scenario.id===current.id)?.route
  const visibleRows=rows.filter((_,index)=>{
    if(index===3)return currentRoute?.duration!=="not_applicable"
    if(index===4)return currentRoute?.mcv!=="not_applicable"
    if(index===5)return currentRoute?.treatment!==null
    return true
  })
  return <div className={styles.combinationLayout}><div className={styles.combinationList}><div className={styles.combinationCount}>{combinations.length} 个结果场景</div>{combinations.map((item)=><button type="button" key={item.id} className={selectedId===item.id?styles.activeItem:""} onClick={()=>{setSelectedId(item.id);setExpandedEvidence(0);setView("edit")}}><b>{String(item.id).padStart(2,"0")}</b><span><strong>{item.name}</strong><small>{item.conditions.join(" · ")}</small></span><ChevronRight size={14}/></button>)}</div><div className={styles.combinationEditor}><div className={styles.combinationHeader}><div><span>结果场景 {String(current.id).padStart(2,"0")} · 来源示例 {current.source}</span><h2>{current.name}</h2></div><div><label className={styles.pathVisibility}><input type="checkbox" checked={current.showPath} onChange={()=>updateCurrent({showPath:!current.showPath})}/>展示诊疗路径入口</label><button type="button" className={styles.secondaryButton} onClick={saveCurrent}><Save size={15}/>保存</button></div></div><div className={styles.combinationTabs}><button type="button" className={view==="edit"?styles.tabActive:""} onClick={()=>setView("edit")}>内容配置</button><button type="button" className={view==="preview"?styles.tabActive:""} onClick={()=>setView("preview")}>完整预览</button></div>{view==="edit"?<div className={styles.combinationScroll}><div className={styles.conditionChips}><span>命中条件</span><div>{current.conditions.map((condition)=><b key={condition}>{condition}</b>)}</div></div><section className={styles.combinationSection}><div className={styles.evidenceSectionHeader}><h3>根据指标对照</h3><button type="button" onClick={addEvidence}><Plus size={14}/>新增证据</button></div><div className={styles.evidenceAccordion}>{current.evidence.map((item,index)=><article key={`${current.id}-${index}`}><button type="button" aria-expanded={expandedEvidence===index} onClick={()=>setExpandedEvidence(index)}><span><strong>{item.label}</strong><small>{item.text.split("\n")[0]}</small></span><i className={item.state==="符合"?styles.goodTag:item.state==="不符合"?styles.badTag:styles.neutralTag}>{item.state}</i><ChevronRight size={14}/></button>{expandedEvidence===index?<div className={styles.evidenceEditorFields}><div className={styles.evidenceMetaRow}><label>证据名称<input maxLength={50} value={item.label} onChange={(event)=>updateEvidence(index,{label:event.target.value})}/></label><label>对照状态<select value={item.state} onChange={(event)=>updateEvidence(index,{state:event.target.value as MatchState})}><option>符合</option><option>不符合</option><option>未知</option></select></label><div className={styles.evidenceActions}><button type="button" aria-label={`上移${item.label}`} disabled={index===0} onClick={()=>moveEvidence(index,-1)}><ArrowUp size={14}/></button><button type="button" aria-label={`下移${item.label}`} disabled={index===current.evidence.length-1} onClick={()=>moveEvidence(index,1)}><ArrowDown size={14}/></button><button type="button" aria-label={`删除${item.label}`} disabled={current.evidence.length===1} onClick={()=>removeEvidence(index)}><Trash2 size={14}/></button></div></div><label>具体内容<textarea maxLength={1000} ref={(node)=>{textRefs.current[`evidence-${index}`]=node}} value={item.text} onFocus={()=>setActiveTarget(`evidence-${index}`)} onChange={(event)=>updateEvidence(index,{text:event.target.value})}/></label></div>:null}</article>)}</div></section><section className={styles.combinationSection}><h3>指标对照结果</h3><textarea className={styles.summaryInput} maxLength={1000} ref={(node)=>{textRefs.current.summary=node}} value={current.summary} onFocus={()=>setActiveTarget("summary")} onChange={(event)=>updateCurrent({summary:event.target.value})}/></section><button type="button" className={styles.variableToggle} aria-expanded={variablesOpen} onClick={()=>setVariablesOpen((value)=>!value)}><Plus size={14}/>插入变量</button>{variablesOpen?<div className={styles.variablePicker}><span>点击变量插入当前编辑框</span><div>{contentVariables.map((variable)=><button type="button" key={variable.token} onClick={()=>insertVariable(variable.token)}><strong>{variable.label}</strong><small>{variable.token} · 示例：{variable.example}</small></button>)}</div></div>:null}</div>:<div className={styles.previewScroll}><section className={styles.fullResultPreview}><span>完整结果预览</span><h3>CBC-MDS 指标对照参考</h3><div className={styles.previewTable}><div><b>指标</b><b>指南参考区间/条件</b></div>{visibleRows.map(([name,rule])=><div key={name}><span>{name}</span><strong>{rule}</strong></div>)}</div><h4>根据指标对照</h4><div className={styles.previewEvidence}>{current.evidence.map((item,index)=><div key={index}><b>{evidenceSymbol(item.state)}</b><span>{applyPreviewVariables(item.text,config,current.id).split("\n").map((line,lineIndex)=><small key={lineIndex}>{line}</small>)}</span></div>)}</div><div className={styles.previewBox}><strong>指标对照结果</strong><p>{applyPreviewVariables(current.summary,config,current.id)}</p></div>{references.map((guide,index)=><small className={styles.previewCitation} key={guide.id}>[{index+1}] {guide.title}（{guide.year}）</small>)}<p className={styles.disclaimer}>{disclaimer}</p>{current.showPath?<button type="button">查看诊疗路径</button>:null}</section></div>}</div></div>
}

function ResultContent({ config, guides, notify }: { config:AssessmentConfig; guides:Guide[]; notify:(message:string)=>void }) {
  const [tab,setTab]=useState<ContentTab>("combinations")
  const [combinations,setCombinations]=useState(initialResultCombinations)
  const [disclaimer,setDisclaimer]=useState("本工具仅用于报告指标与指南参考区间/条件的对比展示，不提供诊断建议。结果仅供医学专业人员参考，请结合临床实际情况综合判断。")
  const [referenceIds,setReferenceIds]=useState<number[]>([1])
  const references=referenceIds.map((id)=>guides.find((guide)=>guide.id===id)).filter((guide):guide is Guide=>Boolean(guide))
  return <div className={styles.stack}><PageHeading title="结果内容" description="维护12个结果场景的展示内容；场景编号、顺序和命中条件固定。"/><div className={styles.dashboardNotice}>持续时间未达到阈值与不确定进入同一非长期路由；治疗未足疗程、未使用或未选择固定映射为未知。</div><div className={styles.tabBar}><button type="button" className={tab==="combinations"?styles.tabActive:""} onClick={()=>setTab("combinations")}>结果场景</button><button type="button" className={tab==="common"?styles.tabActive:""} onClick={()=>setTab("common")}>公共内容</button></div><div hidden={tab!=="combinations"}><ResultCombinationEditor combinations={combinations} setCombinations={setCombinations} config={config} references={references} disclaimer={disclaimer} notify={notify}/></div><div hidden={tab!=="common"}><ResultPageSettings config={config} guides={guides} disclaimer={disclaimer} setDisclaimer={setDisclaimer} referenceIds={referenceIds} setReferenceIds={setReferenceIds} notify={notify}/></div></div>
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
  const [mobileNav,setMobileNav]=useState(false)
  const [toast,setToast]=useState<string|null>(null)
  const [guides,setGuides]=useState(initialGuides)
  const [roles,setRoles]=useState(initialAdminRoles)
  const [users,setUsers]=useState(initialAdminUsers)
  const toastTimer=useRef<number|null>(null)
  const [config,setConfig]=useState<AssessmentConfig>({maleHgb:String(DEFAULT_SCREENING_VALUES.maleHgb),femaleHgb:String(DEFAULT_SCREENING_VALUES.femaleHgb),hgbOperator:"lt",anc:String(DEFAULT_SCREENING_VALUES.anc),ancOperator:"lt",plt:String(DEFAULT_SCREENING_VALUES.plt),pltOperator:"lt",duration:String(DEFAULT_SCREENING_VALUES.durationMonths),mcv:String(DEFAULT_SCREENING_VALUES.mcv),mcvMode:"fixed",treatmentWeeks:String(DEFAULT_SCREENING_VALUES.treatmentWeeks)})
  useEffect(()=>()=>{if(toastTimer.current!==null)window.clearTimeout(toastTimer.current)},[])
  const notify=(message:string)=>{if(toastTimer.current!==null)window.clearTimeout(toastTimer.current);setToast(message);toastTimer.current=window.setTimeout(()=>setToast(null),2300)}
  if(!loggedIn)return <AdminLogin onLogin={()=>setLoggedIn(true)}/>
  const currentNav=navItems.find((item)=>item.id===section)??navItems[0]
  return <div className={styles.adminShell}><aside className={`${styles.sidebar} ${mobileNav?styles.sidebarOpen:""}`}><div className={styles.brand}><div className={styles.brandMark}><span/><span/><span/></div><div><strong>CBC-MDS Console</strong><small>辅助筛查配置中心</small></div></div><nav className={styles.nav} aria-label="管理后台导航">{navItems.map((item)=>{const Icon=item.icon;return <button type="button" key={item.id} className={section===item.id?styles.navActive:""} onClick={()=>{setSection(item.id);setMobileNav(false)}}><Icon size={18}/><span>{item.label}</span>{section===item.id?<i/>:null}</button>})}</nav><div className={styles.sidebarFoot}><div className={styles.profile}><span>医</span><div><strong>超级管理员</strong><small>全部后台权限</small></div></div></div></aside><div className={styles.mainArea}><header className={styles.topbar}><div className={styles.breadcrumb}><button type="button" className={styles.mobileMenu} onClick={()=>setMobileNav((value)=>!value)} aria-label="打开导航"><Menu size={20}/></button><span>管理后台</span><ChevronRight size={14}/><strong>{currentNav.label}</strong></div><div className={styles.topStatus}><span><i/>演示数据</span><button type="button" aria-label="数据口径说明" onClick={()=>notify("看板按已完成、非测试、非作废的筛查记录统计")}><CircleAlert size={17}/></button></div></header><main className={styles.content}><div hidden={section!=="dashboard"}><Dashboard onNavigate={setSection}/></div><div hidden={section!=="assessment"}><Assessment config={config} setConfig={setConfig} notify={notify}/></div><div hidden={section!=="content"}><ResultContent config={config} guides={guides} notify={notify}/></div><div hidden={section!=="pathway"}><Pathway guides={guides} notify={notify}/></div><div hidden={section!=="guides"}><Guides guides={guides} setGuides={setGuides} notify={notify}/></div><div hidden={section!=="users"}><UserManagement users={users} setUsers={setUsers} roles={roles} notify={notify}/></div><div hidden={section!=="roles"}><RoleManagement roles={roles} setRoles={setRoles} users={users} notify={notify}/></div></main></div>{toast?<div className={styles.toast} role="status" aria-live="polite"><Check size={16}/>{toast}</div>:null}</div>
}
