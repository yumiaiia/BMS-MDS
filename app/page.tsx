"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  Image as ImageIcon,
  MoreHorizontal,
  PencilLine,
  ShieldCheck,
  SquareCheckBig,
  Wifi,
  X,
} from "lucide-react"

import {
  patientConsentDoc,
  privacyPolicy,
  userAgreement,
  type LegalDoc,
} from "./legal-text"
import {
  DEFAULT_SCREENING_VALUES,
  TREATMENT_OPTIONS,
  type TreatmentInput,
} from "@/lib/screening-rules"

type AppView = "login" | "register" | "report" | "processing"
type CertType = "qualification" | "practice"

const CERT_RULES: Record<CertType, { label: string; lengths: number[] }> = {
  qualification: { label: "医师资格证书", lengths: [24, 27] },
  practice: { label: "医师执业证书", lengths: [15, 16] },
}

const ALL_CERT_LENGTHS = [15, 16, 24, 27]
const DURATION_MONTHS = DEFAULT_SCREENING_VALUES.durationMonths
const TREATMENT_WEEKS = DEFAULT_SCREENING_VALUES.treatmentWeeks

function certLengthError(certType: CertType, value: string) {
  const rule = CERT_RULES[certType]
  if (!value) return "请填写证书编号"
  if (!/^\d+$/.test(value)) return "证书编号应为纯数字"
  if (!rule.lengths.includes(value.length)) {
    return `${rule.label}编号应为 ${rule.lengths.join(" 位或 ")} 位数字`
  }
  return null
}

function loginCertError(value: string) {
  if (!value) return "请填写证书编号"
  if (!/^\d+$/.test(value)) return "证书编号应为纯数字"
  if (!ALL_CERT_LENGTHS.includes(value.length)) {
    return "证书编号应为 15、16、24 或 27 位数字"
  }
  return null
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, "")
}

export default function Page() {
  const [view, setView] = useState<AppView>("login")
  const [toast, setToast] = useState<string | null>(null)
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(timer)
  }, [toast])

  const navTitle =
    view === "login"
      ? "登录"
      : view === "register"
        ? "注册"
        : view === "processing"
          ? "分析进度"
          : "新增筛查"

  return (
    <div className="flex min-h-[100svh] items-center justify-center md:py-4">
      <div
        className={`relative mx-auto flex min-h-[100svh] w-full max-w-[375px] flex-col overflow-hidden md:min-h-[812px] md:rounded-[28px] md:shadow-[0_18px_70px_rgba(31,36,48,0.16)] ${
          view === "report" || view === "processing" ? "bg-[#f5f6f8]" : "cbc-auth-canvas"
        }`}
      >
        <StatusBar />
        <NavBar
          title={navTitle}
          onBack={view === "register" ? () => setView("login") : undefined}
        />

        {view === "login" ? (
          <LoginView
            onRegister={() => setView("register")}
            onLoggedIn={() => setView("report")}
            onOpenLegal={setLegalDoc}
            onToast={setToast}
          />
        ) : view === "register" ? (
          <RegisterView
            onRegistered={() => setView("report")}
            onOpenLegal={setLegalDoc}
            onToast={setToast}
          />
        ) : view === "report" ? (
          <ReportView
            onOpenLegal={setLegalDoc}
            onToast={setToast}
            onSubmitted={() => setView("processing")}
          />
        ) : (
          <ProcessingView onCreateAnother={() => setView("report")} />
        )}

        <LegalSheet doc={legalDoc} onClose={() => setLegalDoc(null)} />
        {toast ? <Toast text={toast} /> : null}
      </div>
    </div>
  )
}

function StatusBar() {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between bg-white px-5 text-[#1f2430]">
      <span className="text-[15px] font-semibold tracking-tight">9:41</span>
      <div className="flex items-center gap-1.5">
        <span className="flex items-end gap-[2px]" aria-hidden="true">
          <span className="h-[4px] w-[3px] rounded-sm bg-[#1f2430]" />
          <span className="h-[6px] w-[3px] rounded-sm bg-[#1f2430]" />
          <span className="h-[8px] w-[3px] rounded-sm bg-[#1f2430]" />
          <span className="h-[10px] w-[3px] rounded-sm bg-[#1f2430]" />
        </span>
        <Wifi size={15} strokeWidth={2.2} />
        <span
          className="flex h-[12px] w-[23px] items-center rounded-[3px] border border-[#1f2430]/40 p-[1.5px]"
          aria-hidden="true"
        >
          <span className="h-full w-[70%] rounded-[1.5px] bg-[#1f2430]" />
        </span>
      </div>
    </div>
  )
}

function NavBar({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="relative flex h-11 shrink-0 items-center justify-center border-b border-[#ececf0] bg-white px-3">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="absolute left-2 flex h-8 w-8 items-center justify-center rounded-full text-[#1f2430]"
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </button>
      ) : null}
      <span className="text-[16px] font-semibold text-[#1f2430]">{title}</span>
      <div
        className="absolute right-2 flex h-[30px] items-center rounded-full border border-[#1f2430]/10 bg-[#f7f7f8] px-2.5"
        aria-hidden="true"
      >
        <MoreHorizontal size={17} strokeWidth={2.4} className="text-[#4a5160]" />
        <span className="mx-2 h-3.5 w-px bg-[#1f2430]/12" />
        <span className="flex h-[15px] w-[15px] items-center justify-center rounded-full border-[1.6px] border-[#4a5160]">
          <span className="h-[5px] w-[5px] rounded-full bg-[#4a5160]" />
        </span>
      </div>
    </div>
  )
}

function Toast({ text }: { text: string }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-28 z-[70] flex justify-center px-8">
      <div
        role="status"
        className="max-w-full rounded-[10px] bg-[#1f2430]/88 px-4 py-2.5 text-center text-[13px] leading-[1.5] text-white shadow-[0_8px_24px_rgba(31,36,48,0.22)] duration-200 animate-in fade-in"
      >
        {text}
      </div>
    </div>
  )
}

function AuthButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-full py-3.5 text-[15px] font-semibold tracking-[0.02em] transition-colors ${
        disabled
          ? "bg-[#e7e3ec] text-[#a9a4b3]"
          : "bg-edta-500 text-white shadow-[0_3px_10px_rgba(192,38,211,0.18)] active:bg-edta-700"
      }`}
    >
      {children}
    </button>
  )
}

function AuthCheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
        checked ? "border-edta-500 bg-edta-500" : "border-[#c8c3d0] bg-white"
      }`}
    >
      {checked ? <Check size={11} strokeWidth={3.6} className="text-white" /> : null}
    </span>
  )
}

function UnderlineField({
  label,
  value,
  placeholder,
  error,
  mono,
  maxLength,
  onChange,
  onBlur,
  children,
}: {
  label: string
  value: string
  placeholder: string
  error?: string | null
  mono?: boolean
  maxLength?: number
  onChange: (value: string) => void
  onBlur?: () => void
  children?: React.ReactNode
}) {
  const [focused, setFocused] = useState(false)

  return (
    <div>
      <label className="block">
        <span className="block text-[12px] text-slate">{label}</span>
        <input
          className={`mt-2 block w-full bg-transparent pb-2 text-ink outline-none placeholder:text-[#b3aebd] ${
            mono
              ? "font-mono text-[17px] tracking-[0.14em] placeholder:tracking-normal placeholder:font-sans placeholder:text-[14px]"
              : "text-[16px]"
          }`}
          inputMode={mono ? "numeric" : undefined}
          maxLength={maxLength}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            onBlur?.()
          }}
        />
      </label>
      <span
        className={`block transition-colors ${
          error
            ? "h-[1.5px] bg-venous"
            : focused
              ? "h-[1.5px] bg-edta-500"
              : "h-px bg-hairline"
        }`}
      />
      {children}
      {error ? (
        <p className="mt-2 text-[12px] text-venous">{error}</p>
      ) : null}
    </div>
  )
}

function ListRow({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex items-center gap-3 px-4 py-3.5">
      <span className="w-14 shrink-0 text-[14px] text-slate">{label}</span>
      <input
        className="min-w-0 flex-1 bg-transparent text-right text-[15px] text-ink outline-none placeholder:text-[#b3aebd]"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[]
  value: string
  onChange: (key: string) => void
}) {
  const index = options.findIndex((option) => option.key === value)

  return (
    <div
      role="radiogroup"
      aria-label="证书类型"
      className="relative flex rounded-[10px] bg-[#eeeaf2] p-[3px]"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-[3px] rounded-[8px] bg-white shadow-[0_1px_3px_rgba(23,22,28,0.1)] transition-transform duration-200"
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
          transform: `translateX(calc(${index} * 100%))`,
          left: 3,
        }}
      />
      {options.map((option) => {
        const active = option.key === value
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.key)}
            className={`relative z-10 flex-1 rounded-[8px] py-2.5 text-[13px] transition-colors ${
              active ? "font-semibold text-edta-700" : "text-slate"
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function DigitRuler({ count, legalLengths }: { count: number; legalLengths: number[] }) {
  const longest = legalLengths[legalLengths.length - 1]
  const target = legalLengths.find((length) => count <= length) ?? longest
  const exact = legalLengths.includes(count)
  const over = count > longest

  return (
    <div className="mt-2 flex items-center gap-2.5">
      <span className="flex flex-1 gap-[2px]" aria-hidden="true">
        {Array.from({ length: target }, (_, position) => (
          <span
            key={position}
            className={`h-[3px] flex-1 rounded-full transition-colors ${
              position < count
                ? over
                  ? "bg-venous"
                  : exact
                    ? "bg-edta-500"
                    : "bg-[#d7a8e0]"
                : "bg-[#e4dfe9]"
            }`}
          />
        ))}
      </span>
      <span
        className={`shrink-0 font-mono text-[11.5px] tracking-[0.04em] ${
          over ? "text-venous" : exact ? "text-edta-700" : "text-slate"
        }`}
      >
        {over ? `${count} / ${longest}` : exact ? `${count} ✓` : `${count} / ${target}`}
      </span>
    </div>
  )
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-full py-3.5 text-[15px] font-semibold text-white transition-colors ${
        disabled ? "bg-[#e3c7e9]" : "bg-[#c026d3] active:bg-[#a81cb8]"
      }`}
    >
      {children}
    </button>
  )
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`mt-[1px] flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full border transition-colors ${
        checked
          ? "border-[#c026d3] bg-[#c026d3]"
          : "border-[#c4c9d2] bg-white"
      }`}
    >
      {checked ? <Check size={11} strokeWidth={3.4} className="text-white" /> : null}
    </span>
  )
}

function LoginView({
  onRegister,
  onLoggedIn,
  onOpenLegal,
  onToast,
}: {
  onRegister: () => void
  onLoggedIn: () => void
  onOpenLegal: (doc: LegalDoc) => void
  onToast: (text: string) => void
}) {
  const [certNo, setCertNo] = useState("")
  const [name, setName] = useState("")
  const [certError, setCertError] = useState<string | null>(null)

  const canSubmit = certNo.length > 0 && name.trim().length > 0

  function submit() {
    const error = loginCertError(certNo)
    setCertError(error)
    if (error) return
    onToast("登录成功")
    onLoggedIn()
  }

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-10">
      <p className="font-mono text-[11px] tracking-[0.18em] text-edta-700">
        MDS · 骨髓增生异常综合征
      </p>
      <h1 className="mt-4 text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        CBC-MDS 辅助筛查
      </h1>

      <div className="mt-10 space-y-7">
        <UnderlineField
          label="医师资格证书 / 执业证书编号"
          value={certNo}
          placeholder="请输入证书编号"
          error={certError}
          mono
          maxLength={27}
          onChange={(value) => {
            setCertNo(onlyDigits(value))
            setCertError(null)
          }}
        >
          {certNo ? (
            <DigitRuler count={certNo.length} legalLengths={ALL_CERT_LENGTHS} />
          ) : null}
        </UnderlineField>

        <UnderlineField
          label="姓名"
          value={name}
          placeholder="请输入姓名"
          onChange={setName}
        />
      </div>

      <div className="mt-10">
        <AuthButton onClick={submit} disabled={!canSubmit}>
          登录
        </AuthButton>
      </div>

      <button
        type="button"
        onClick={onRegister}
        className="mt-5 text-center text-[13px] text-slate"
      >
        还没有账号？
        <span className="font-semibold text-edta-700">立即注册</span>
      </button>

      <div className="mt-auto pt-10">
        <span className="block h-px bg-hairline" />
        <p className="mt-4 text-center font-mono text-[10.5px] tracking-[0.08em] text-slate">
          本平台内容仅供医疗专业人士参考
        </p>
        <p className="mt-2 flex justify-center gap-4 text-[11.5px]">
          <button
            type="button"
            className="text-edta-700"
            onClick={() => onOpenLegal(userAgreement)}
          >
            《用户协议》
          </button>
          <button
            type="button"
            className="text-edta-700"
            onClick={() => onOpenLegal(privacyPolicy)}
          >
            《隐私政策》
          </button>
        </p>
      </div>
    </div>
  )
}

function RegisterView({
  onRegistered,
  onOpenLegal,
  onToast,
}: {
  onRegistered: () => void
  onOpenLegal: (doc: LegalDoc) => void
  onToast: (text: string) => void
}) {
  const [name, setName] = useState("")
  const [hospital, setHospital] = useState("")
  const [department, setDepartment] = useState("")
  const [certType, setCertType] = useState<CertType>("qualification")
  const [certNo, setCertNo] = useState("")
  const [certError, setCertError] = useState<string | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [shake, setShake] = useState(false)

  const rule = CERT_RULES[certType]
  const canSubmit =
    name.trim().length > 0 &&
    hospital.trim().length > 0 &&
    department.trim().length > 0 &&
    certNo.length > 0

  useEffect(() => {
    if (!shake) return
    const timer = setTimeout(() => setShake(false), 420)
    return () => clearTimeout(timer)
  }, [shake])

  function switchCertType(next: CertType) {
    setCertType(next)
    setCertError(certNo ? certLengthError(next, certNo) : null)
  }

  function submit() {
    const error = certLengthError(certType, certNo)
    setCertError(error)
    if (error) return
    if (!agreed) {
      setShake(true)
      onToast("请先阅读并同意《用户协议》和《隐私政策》")
      return
    }
    onToast("注册成功")
    onRegistered()
  }

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6">
      <p className="text-[12px] leading-[1.7] text-slate">
        为确认您的医疗专业人士身份，请填写以下信息。医师资格证书与执业证书编号提供其一即可。
      </p>

      <div className="mt-6 overflow-hidden rounded-[16px] border border-hairline bg-white">
        <ListRow
          label="姓名"
          value={name}
          placeholder="请输入真实姓名"
          onChange={setName}
        />
        <span className="ml-4 block h-px bg-hairline" />
        <ListRow
          label="医院"
          value={hospital}
          placeholder="请输入执业医院全称"
          onChange={setHospital}
        />
        <span className="ml-4 block h-px bg-hairline" />
        <ListRow
          label="科室"
          value={department}
          placeholder="请输入所在科室"
          onChange={setDepartment}
        />
      </div>

      <div className="mt-7">
        <span className="block text-[12px] text-slate">证书类型</span>
        <div className="mt-2">
          <SegmentedControl
            options={(Object.keys(CERT_RULES) as CertType[]).map((type) => ({
              key: type,
              label: CERT_RULES[type].label,
            }))}
            value={certType}
            onChange={(key) => switchCertType(key as CertType)}
          />
        </div>
      </div>

      <div className="mt-7">
        <UnderlineField
          label="证书编号"
          value={certNo}
          placeholder={`请输入 ${rule.lengths.join(" 位或 ")} 位数字`}
          error={certError}
          mono
          maxLength={rule.lengths[rule.lengths.length - 1]}
          onChange={(value) => {
            setCertNo(onlyDigits(value))
            setCertError(null)
          }}
          onBlur={() => setCertError(certNo ? certLengthError(certType, certNo) : null)}
        >
          {certNo ? (
            <DigitRuler count={certNo.length} legalLengths={rule.lengths} />
          ) : null}
        </UnderlineField>
      </div>

      <div className={`mt-8 flex items-start gap-2.5 ${shake ? "cbc-shake" : ""}`}>
        <button
          type="button"
          aria-pressed={agreed}
          aria-label="同意用户协议和隐私政策"
          className="mt-[3px]"
          onClick={() => setAgreed((prev) => !prev)}
        >
          <AuthCheckBox checked={agreed} />
        </button>
        <p className="text-[12px] leading-[1.8] text-slate">
          <button type="button" onClick={() => setAgreed((prev) => !prev)}>
            我已阅读并同意
          </button>
          <button
            type="button"
            className="text-edta-700"
            onClick={() => onOpenLegal(userAgreement)}
          >
            《用户协议》
          </button>
          和
          <button
            type="button"
            className="text-edta-700"
            onClick={() => onOpenLegal(privacyPolicy)}
          >
            《隐私政策》
          </button>
        </p>
      </div>

      <div className="mt-7">
        <AuthButton onClick={submit} disabled={!canSubmit}>
          注册并登录
        </AuthButton>
      </div>
    </div>
  )
}

const SEX_OPTIONS = [
  { value: "male", label: "男" },
  { value: "female", label: "女" },
]
const DURATION_OPTIONS = [
  { value: "matched", label: `达到（≥${DURATION_MONTHS}个月）` },
  { value: "unmatched", label: `未达到（＜${DURATION_MONTHS}个月）` },
  { value: "unknown", label: "不确定" },
]

type VisibleTreatmentInput = Exclude<TreatmentInput, "unselected">

function ReportView({
  onOpenLegal,
  onToast,
  onSubmitted,
}: {
  onOpenLegal: (doc: LegalDoc) => void
  onToast: (text: string) => void
  onSubmitted: () => void
}) {
  const [referenceSex, setReferenceSex] = useState<string | null>(null)
  const [duration, setDuration] = useState<string | null>(null)
  const [treatment, setTreatment] = useState<VisibleTreatmentInput | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [consentGiven, setConsentGiven] = useState(false)
  const [consentOpen, setConsentOpen] = useState(false)
  const [actionSheetOpen, setActionSheetOpen] = useState(false)
  const uploadSeq = useRef(1)

  function requestUpload() {
    if (fileName) {
      setConsentGiven(false)
      setConsentOpen(true)
      return
    }
    if (consentGiven) {
      setActionSheetOpen(true)
      return
    }
    setConsentOpen(true)
  }

  function pickImage(source: "camera" | "album") {
    setActionSheetOpen(false)
    const seq = String(uploadSeq.current++).padStart(2, "0")
    setFileName(`${source === "camera" ? "拍照" : "相册"}_血常规报告_${seq}.jpg`)
    onToast("报告单已上传")
  }

  function submit() {
    if (!referenceSex) {
      onToast("请先选择检验参考性别")
      return
    }
    if (!duration) {
      onToast("请先选择血细胞减少持续时间")
      return
    }
    if (!consentGiven) {
      onToast("请先确认已获得患者知情同意")
      return
    }
    if (!fileName) {
      onToast("请先上传血常规报告单")
      return
    }
    onToast("已提交，正在分析")
    onSubmitted()
  }

  return (
    <>
      <div className="cbc-scrollbar flex-1 overflow-y-auto px-4 pb-6 pt-4">
        <SectionTitle icon={<PencilLine size={16} strokeWidth={2.2} />} text="筛查信息" />
        <div className="mt-2.5 rounded-[12px] bg-white p-4">
          <p className="text-[13.5px] text-[#4a5160]">
            检验参考性别
            <span className="ml-1.5 text-[#e5484d]">*</span>
          </p>
          <p className="mt-1 text-[11.5px] leading-[1.6] text-[#9aa1ae]">
            用于选择 HGB 男性或女性参考阈值
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {SEX_OPTIONS.map((option) => (
              <OptionButton
                key={option.value}
                label={option.label}
                active={referenceSex === option.value}
                onClick={() => setReferenceSex(option.value)}
              />
            ))}
          </div>

          <p className="mt-5 text-[13.5px] text-[#4a5160]">
            血细胞减少持续时间
            <span className="ml-1.5 text-[#e5484d]">*</span>
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {DURATION_OPTIONS.map((option) => (
              <OptionButton
                key={option.value}
                label={option.label}
                active={duration === option.value}
                onClick={() => setDuration(option.value)}
              />
            ))}
          </div>

          <p className="mt-5 text-[13.5px] text-[#4a5160]">
            {TREATMENT_WEEKS} 周维生素 B12 / 叶酸 / 铁剂治疗反应
            <span className="ml-1.5 text-[11.5px] text-[#9aa1ae]">选填</span>
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {TREATMENT_OPTIONS.map((option) => (
              <OptionButton
                key={option.value}
                label={option.label}
                active={treatment === option.value}
                onClick={() =>
                  setTreatment((current) => current === option.value ? null : option.value)
                }
              />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] leading-[1.6] text-[#9aa1ae]">
            未选择时由系统按“未知”处理；未足疗程、未使用与未选择保留各自原始状态。
          </p>
        </div>

        <div className="mt-6">
          <SectionTitle
            icon={<SquareCheckBig size={16} strokeWidth={2.2} />}
            text="血常规报告"
          />
        </div>
        <div className="mt-2.5 rounded-[12px] bg-white p-3">
          {fileName ? (
            <div className="rounded-[10px] bg-[#fdf2fb] p-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-white">
                  <ImageIcon size={22} strokeWidth={1.9} className="text-[#c026d3]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-[#1f2430]">
                    {fileName}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] text-[#9aa1ae]">
                    1.2 MB · 上传成功
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="删除报告单"
                  onClick={() => {
                    setFileName(null)
                    setConsentGiven(false)
                  }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f2430]/8 text-[#4a5160]"
                >
                  <X size={13} strokeWidth={2.6} />
                </button>
              </div>
              <button
                type="button"
                onClick={requestUpload}
                className="mt-3 w-full rounded-[8px] border border-[#f0abfc] bg-white py-2 text-[13px] font-medium text-[#c026d3]"
              >
                重新上传
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={requestUpload}
              className="flex w-full flex-col items-center rounded-[10px] bg-[#fdf2fb] py-10"
            >
              <Camera size={30} strokeWidth={1.7} className="text-[#e6a8ef]" />
              <span className="mt-3.5 text-[14.5px] font-medium text-[#c026d3]">
                点击上传 / 拍照报告单
              </span>
              <span className="mt-1.5 text-[11.5px] text-[#c58bd0]">
                支持 JPG、PNG 格式
              </span>
            </button>
          )}

          <p className="mt-3 rounded-[8px] bg-[#fdf2fb] px-3 py-2 text-[11.5px] leading-[1.6] text-[#a83fb0]">
            请上传字迹清晰、包含 HGB、ANC、PLT 的报告；HGB 降低时还需包含 MCV、单位和参考范围。
          </p>

          <p className="mt-2 flex items-start gap-1.5 px-1 text-[11.5px] leading-[1.65] text-[#9aa1ae]">
            <ShieldCheck size={13} strokeWidth={2.2} className="mt-[2px] shrink-0" />
            <span>
              上传前请确认已获得本次筛查对应患者的知情同意
              <button
                type="button"
                className="text-[#c026d3]"
                onClick={() => onOpenLegal(patientConsentDoc)}
              >
                《患者知情同意书》
              </button>
            </span>
          </p>
        </div>
      </div>

      <div className="shrink-0 border-t border-[#ececf0] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3.5">
        <PrimaryButton onClick={submit}>提交并开始分析</PrimaryButton>
      </div>

      <PatientConsentDialog
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        onOpenLegal={onOpenLegal}
        onConfirm={() => {
          setConsentGiven(true)
          setConsentOpen(false)
          setActionSheetOpen(true)
        }}
      />
      <UploadActionSheet
        open={actionSheetOpen}
        onClose={() => setActionSheetOpen(false)}
        onPick={pickImage}
      />
    </>
  )
}

function ProcessingView({ onCreateAnother }: { onCreateAnother: () => void }) {
  return (
    <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-8">
      <section className="rounded-[18px] bg-white px-5 py-7 text-center shadow-[0_8px_28px_rgba(31,36,48,0.06)]">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fdf2fb] text-[#c026d3]">
          <Clock3 size={26} strokeWidth={1.9} />
        </span>
        <h1 className="mt-4 text-[20px] font-semibold text-[#1f2430]">报告已提交</h1>
        <p className="mt-2 text-[13px] leading-[1.75] text-[#6f7582]" aria-live="polite">
          正在识别报告并进行指标对照，请通过既有分析流程查看结果。
        </p>
        <div className="mt-6 rounded-[12px] bg-[#f7f8fa] px-4 py-3 text-left">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="text-[#6f7582]">当前状态</span>
            <strong className="text-[#c026d3]">分析中</strong>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e9e5ed]">
            <span className="block h-full w-2/3 rounded-full bg-[#c026d3]" />
          </div>
        </div>
      </section>
      <div className="mt-auto pt-6">
        <PrimaryButton onClick={onCreateAnother}>新建另一条筛查</PrimaryButton>
      </div>
    </div>
  )
}

function SectionTitle({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[#c026d3]">
      {icon}
      <span className="text-[14.5px] font-semibold text-[#1f2430]">{text}</span>
    </div>
  )
}

function OptionButton({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-[8px] border py-3 text-[13.5px] transition-colors ${
        active
          ? "border-[#c026d3] bg-[#fdf2fb] font-medium text-[#c026d3]"
          : "border-[#e8eaef] bg-white text-[#4a5160]"
      }`}
    >
      {label}
    </button>
  )
}

function PatientConsentDialog({
  open,
  onClose,
  onConfirm,
  onOpenLegal,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  onOpenLegal: (doc: LegalDoc) => void
}) {
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    if (!open) setChecked(false)
  }, [open])

  if (!open) return null

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#111827]/40 px-7">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-consent-title"
        className="w-full rounded-[14px] bg-white p-5 shadow-[0_18px_40px_rgba(0,0,0,0.24)] duration-200 animate-in fade-in zoom-in-95"
      >
        <div className="flex flex-col items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf2fb]">
            <ShieldCheck size={20} strokeWidth={2.1} className="text-[#c026d3]" />
          </span>
          <h2
            id="patient-consent-title"
            className="mt-2.5 text-[16px] font-semibold text-[#1f2430]"
          >
            患者知情确认
          </h2>
        </div>

        <p className="mt-3 text-[12.5px] leading-[1.75] text-[#4a5160]">
          即将上传本次筛查对应患者的血常规报告。请确认您已说明数据用途、保存期限和患者权利并取得知情同意，且已遮盖或移除可直接识别患者身份的信息。
        </p>

        <button
          type="button"
          onClick={() => setChecked((prev) => !prev)}
          className="mt-3.5 flex w-full items-start gap-2 rounded-[8px] bg-[#f7f8fa] p-2.5 text-left"
        >
          <CheckBox checked={checked} />
          <span className="text-[12.5px] leading-[1.6] text-[#1f2430]">
            我确认已获得本次筛查对应患者或其法定代理人的知情同意
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenLegal(patientConsentDoc)}
          className="mt-2 flex w-full items-center justify-center gap-0.5 text-[12px] text-[#c026d3]"
        >
          查看《患者知情同意书》
          <ChevronRight size={13} strokeWidth={2.4} />
        </button>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#e8eaef] py-3 text-[14px] font-medium text-[#4a5160]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!checked}
            className={`rounded-full py-3 text-[14px] font-semibold text-white transition-colors ${
              checked ? "bg-[#c026d3] active:bg-[#a81cb8]" : "bg-[#e3c7e9]"
            }`}
          >
            确认并上传
          </button>
        </div>
      </div>
    </div>
  )
}

function UploadActionSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (source: "camera" | "album") => void
}) {
  if (!open) return null

  return (
    <div
      className="absolute inset-0 z-50 flex items-end bg-[#111827]/36"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="选择上传方式"
        onClick={(event) => event.stopPropagation()}
        className="w-full rounded-t-[24px] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2.5 duration-200 animate-in slide-in-from-bottom"
      >
        <span className="mx-auto block h-1 w-10 rounded-full bg-[#d9dde5]" />
        <p className="mt-3 text-center text-[12px] text-[#9aa1ae]">选择上传方式</p>
        <div className="mt-2.5 divide-y divide-[#f0f1f4]">
          <button
            type="button"
            onClick={() => onPick("camera")}
            className="flex w-full items-center gap-3 py-3.5 text-left"
          >
            <Camera size={19} strokeWidth={2} className="text-[#c026d3]" />
            <span className="text-[15px] text-[#1f2430]">拍照</span>
          </button>
          <button
            type="button"
            onClick={() => onPick("album")}
            className="flex w-full items-center gap-3 py-3.5 text-left"
          >
            <ImageIcon size={19} strokeWidth={2} className="text-[#c026d3]" />
            <span className="text-[15px] text-[#1f2430]">从相册选择</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 w-full rounded-full bg-[#f5f6f8] py-3 text-[15px] font-medium text-[#4a5160]"
        >
          取消
        </button>
      </div>
    </div>
  )
}

function LegalSheet({
  doc,
  onClose,
}: {
  doc: LegalDoc | null
  onClose: () => void
}) {
  if (!doc) return null

  return (
    <div
      className="absolute inset-0 z-60 flex items-end bg-[#111827]/36"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={doc.title}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[86%] w-full flex-col rounded-t-[24px] bg-white pt-2.5 duration-200 animate-in slide-in-from-bottom"
      >
        <span className="mx-auto block h-1 w-10 shrink-0 rounded-full bg-[#ddd8e3]" />
        <div className="shrink-0 px-6 pb-3 pt-4">
          <h2 className="text-[19px] font-semibold leading-[1.25] tracking-[-0.01em] text-ink">
            {doc.title}
          </h2>
          <p className="mt-1.5 font-mono text-[10.5px] tracking-[0.08em] text-slate">
            更新日期 {doc.updatedAt}
          </p>
        </div>
        <div className="relative flex-1 overflow-hidden">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-white to-transparent"
          />
          <div className="cbc-scrollbar h-full overflow-y-auto px-6 pb-4 pt-1">
            {doc.sections.map((section, index) => {
              const separator = section.heading.indexOf("、")
              const marker = separator > 0 ? section.heading.slice(0, separator) : null
              const title = separator > 0 ? section.heading.slice(separator + 1) : section.heading

              return (
                <div
                  key={section.heading}
                  className={index === 0 ? "" : "mt-5 border-t border-hairline pt-5"}
                >
                  <h3 className="text-[14px] font-semibold text-ink">
                    {marker ? (
                      <span className="font-mono text-[12px] tracking-[0.06em] text-edta-700">
                        {marker}、
                      </span>
                    ) : null}
                    {title}
                  </h3>
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="mt-2 text-[12.5px] leading-[1.85] text-slate"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              )
            })}
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-white to-transparent"
          />
        </div>
        <div className="shrink-0 border-t border-hairline px-6 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3.5">
          <AuthButton onClick={onClose}>我已知悉</AuthButton>
        </div>
      </div>
    </div>
  )
}
