"use client"

import { useCallback, useEffect, useState } from "react"
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Lock,
  LogOut,
  MoreHorizontal,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  SquareCheckBig,
  UserRound,
  Wifi,
  X,
} from "lucide-react"

import {
  collectedPersonalInformation,
  patientConsentDoc,
  privacyPolicy,
  userAgreement,
  type LegalDoc,
} from "./legal-text"
import {
  confirmDemoDocument,
  enterDemoWechat,
  hasDemoConfirmation,
  loginDemoCertificate,
  maskCertificate,
  registerDemoCertificate,
  startDemoUpload,
  type CertificateInput,
  type DemoUser,
  type LegalConfirmation,
} from "@/lib/prototype-data"
import {
  DEFAULT_SCREENING_VALUES,
  TREATMENT_OPTIONS,
  evaluateScreening,
  type DurationInput,
  type ReferenceSex,
  type ScreeningEvaluation,
  type ScreeningEvaluationResult,
  type ScreeningFieldErrors,
  type ScreeningInput,
  type TreatmentInput,
} from "@/lib/screening-rules"
import {
  USER_RESULT_DISCLAIMER,
  USER_RESULT_REFERENCES,
  renderResultTemplate,
  resolveResultPresentation,
  treatmentInputLabel,
} from "@/lib/result-content"
import { ResultDisplay, type ResultDisplayRow } from "./components/result-display"

type AppView = "login" | "register" | "confirmation" | "report" | "profile" | "verification" | "result"
type CertType = CertificateInput["certType"]
type ReportOptions = Pick<ScreeningInput, "durationInput" | "treatmentInput">
type ReportValues = Omit<ScreeningInput, keyof ReportOptions>
type UploadStep = { kind: "confirm" } | { kind: "choose" }

const EMPTY_REPORT_OPTIONS: ReportOptions = { durationInput: "", treatmentInput: "unselected" }
const SESSION_IDLE_MS = 15 * 60 * 1000
const REQUIRED_DOCUMENTS: { type: LegalConfirmation; doc: LegalDoc }[] = [
  { type: "agreement", doc: userAgreement },
  { type: "privacy", doc: privacyPolicy },
  { type: "information", doc: collectedPersonalInformation },
]
const UPLOAD_PRIVACY_NOTICE = "您应在上传前遮盖或去除报告单上的患者身份信息/隐私信息以及报告中与分析无关的个人信息，仅向我们提供匿名化处理后的数据；如相关报告仍保留前述可识别患者身份的个人信息，我们将基于人工智能或其他自动化技术对该等个人信息进行遮盖/去除，并提取分析所需的检验项目及数值；请确认您已在适用法律要求时取得所在医疗机构及患者的合法授权。"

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

function createMockReportValues(): ReportValues {
  return {
    referenceSex: "",
    hgbValue: "108",
    hgbUnit: "g/L",
    ancValue: "1.2",
    pltValue: "120",
    mcvValue: "85",
    mcvReferenceLower: String(DEFAULT_SCREENING_VALUES.mcv),
  }
}

const NAV_TITLES: Record<AppView, string> = {
  login: "登录",
  register: "注册",
  confirmation: "使用前确认",
  report: "新增筛查",
  profile: "个人中心",
  verification: "数据核对",
  result: "MDS指南指标对照结果",
}

export default function Page() {
  const [view, setView] = useState<AppView>("login")
  const [currentUser, setCurrentUser] = useState<DemoUser | null>(null)
  const [missingDocuments, setMissingDocuments] = useState<LegalConfirmation[]>([])
  const [confirmationError, setConfirmationError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null)
  const [reportOptions, setReportOptions] = useState<ReportOptions>(EMPTY_REPORT_OPTIONS)
  const [reportValues, setReportValues] = useState<ReportValues | null>(null)
  const [evaluation, setEvaluation] = useState<ScreeningEvaluation | null>(null)
  const [uploadStep, setUploadStep] = useState<UploadStep | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const clearScreening = useCallback(() => {
    setReportOptions(EMPTY_REPORT_OPTIONS)
    setReportValues(null)
    setEvaluation(null)
    setUploadStep(null)
    setUploadError(null)
  }, [])

  const endSession = useCallback((message: string | null) => {
    clearScreening()
    setCurrentUser(null)
    setMissingDocuments([])
    setConfirmationError(null)
    setLegalDoc(null)
    setView("login")
    setToast(message)
  }, [clearScreening])

  const userId = currentUser?.id
  useEffect(() => {
    if (userId === undefined) return

    let deadline = Date.now() + SESSION_IDLE_MS
    let timer: number
    const expire = () => endSession("演示会话因闲置已结束，本次筛查数据已清除")
    const checkDeadline = () => {
      window.clearTimeout(timer)
      const remaining = deadline - Date.now()
      if (remaining <= 0) expire()
      else timer = window.setTimeout(checkDeadline, remaining)
    }
    const noteActivity = () => {
      if (Date.now() >= deadline) expire()
      else deadline = Date.now() + SESSION_IDLE_MS
    }
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) endSession(null)
    }
    const activityEvents = ["pointerdown", "keydown", "input", "scroll"]
    checkDeadline()
    for (const event of activityEvents) window.addEventListener(event, noteActivity, { capture: true, passive: true })
    document.addEventListener("visibilitychange", checkDeadline)
    window.addEventListener("pageshow", handlePageShow)
    return () => {
      window.clearTimeout(timer)
      for (const event of activityEvents) window.removeEventListener(event, noteActivity, true)
      document.removeEventListener("visibilitychange", checkDeadline)
      window.removeEventListener("pageshow", handlePageShow)
    }
  }, [endSession, userId])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  function beginSession(user: DemoUser, missing: LegalConfirmation[]) {
    clearScreening()
    setCurrentUser(user)
    setMissingDocuments(missing)
    setConfirmationError(null)
    setToast(null)
    setView(missing.length > 0 ? "confirmation" : "report")
  }

  function enterExistingUser(user: DemoUser) {
    const missing = REQUIRED_DOCUMENTS.map(({ type }) => type).filter((type) => !hasDemoConfirmation(user.id, type))
    beginSession(user, missing)
  }

  function confirmDocument(type: LegalConfirmation) {
    if (!currentUser || !missingDocuments.includes(type)) return
    try {
      confirmDemoDocument(currentUser, type)
      setMissingDocuments((current) => current.filter((item) => item !== type))
      setConfirmationError(null)
    } catch {
      setConfirmationError("无法保存本次确认。请检查浏览器是否允许本地存储后重试。")
    }
  }

  function closeUpload() {
    setUploadStep(null)
    setUploadError(null)
  }

  function confirmUpload() {
    if (!currentUser || uploadStep?.kind !== "confirm") return
    try {
      startDemoUpload(currentUser)
      setUploadError(null)
      setUploadStep({ kind: "choose" })
    } catch {
      setUploadError("无法保存上传前确认，尚未打开选择面板。请检查浏览器是否允许本地存储后重试。")
    }
  }

  function pickDemoReport() {
    if (uploadStep?.kind !== "choose") return
    closeUpload()
    setReportValues(createMockReportValues())
    setEvaluation(null)
    setView("verification")
    setToast("已选用虚构报告，请核对演示数据")
  }

  function updateVerification({ durationInput, treatmentInput, ...values }: ScreeningInput) {
    setReportOptions({ durationInput, treatmentInput })
    setReportValues(values)
    setEvaluation(null)
  }

  function removeReport() {
    setReportValues(null)
    setEvaluation(null)
    setToast(null)
  }

  function resetScreening() {
    clearScreening()
    setToast(null)
    setView("report")
  }

  function evaluateVerifiedData(input: ScreeningInput): ScreeningEvaluationResult {
    const result = evaluateScreening(input)
    if (result.kind === "ready") {
      setEvaluation(result.evaluation)
      setView("result")
    }
    return result
  }

  const onBack = view === "register"
    ? () => setView("login")
    : view === "confirmation"
      ? () => endSession(null)
      : view === "profile" || view === "verification"
        ? () => setView("report")
        : view === "result"
          ? () => {
              setEvaluation(null)
              setView("verification")
            }
          : undefined

  const businessPage = ["report", "profile", "verification", "result"].includes(view)

  return (
    <div className="flex min-h-[100svh] items-center justify-center md:py-4">
      <div
        className={`relative mx-auto flex h-[100svh] w-full max-w-[375px] flex-col overflow-hidden md:h-[812px] md:max-h-[calc(100svh-2rem)] md:rounded-[28px] md:shadow-[0_18px_70px_rgba(31,36,48,0.16)] ${businessPage ? "bg-[#f5f6f8]" : "cbc-auth-canvas"}`}
      >
        <div className="flex min-h-0 flex-1 flex-col" inert={legalDoc !== null || uploadStep !== null}>
          <StatusBar />
          <NavBar
            title={NAV_TITLES[view]}
            onBack={onBack}
            onProfile={view === "report" ? () => setView("profile") : undefined}
          />
          <div className="flex shrink-0 items-start gap-2 border-b border-edta-700/15 bg-edta-050 px-4 py-2.5 text-[12px] leading-[1.5] text-edta-700">
            <span className="shrink-0 border-l-2 border-edta-500 pl-2 font-semibold">仅演示</span>
            <span>请勿输入真实个人资料或使用真实报告。</span>
          </div>

          {view === "login" ? (
            <LoginView onRegister={() => { setToast(null); setView("register") }} onEnter={enterExistingUser} onOpenLegal={setLegalDoc} />
          ) : view === "register" ? (
            <RegisterView onRegistered={(user) => beginSession(user, [])} onOpenLegal={setLegalDoc} />
          ) : view === "confirmation" && currentUser ? (
            <ConfirmationView
              missing={missingDocuments}
              error={confirmationError}
              onConfirm={confirmDocument}
              onOpenLegal={setLegalDoc}
              onContinue={() => { if (missingDocuments.length === 0) setView("report") }}
            />
          ) : view === "report" && currentUser ? (
            <ReportView
              options={reportOptions}
              onOptionsChange={setReportOptions}
              hasReport={reportValues !== null}
              onRequestUpload={() => { setUploadError(null); setUploadStep({ kind: "confirm" }) }}
              onRemoveReport={removeReport}
              onContinue={() => { if (reportValues) setView("verification") }}
            />
          ) : view === "profile" && currentUser ? (
            <ProfileView user={currentUser} onOpenLegal={setLegalDoc} onLogOut={() => endSession("已退出登录")} />
          ) : view === "verification" && currentUser && reportValues ? (
            <VerificationView value={{ ...reportValues, ...reportOptions }} onChange={updateVerification} onEvaluate={evaluateVerifiedData} onToast={setToast} />
          ) : view === "result" && currentUser && evaluation ? (
            <ResultView evaluation={evaluation} onReset={resetScreening} onToast={setToast} />
          ) : null}
        </div>

        {legalDoc ? (
          <LegalSheet doc={legalDoc} onClose={() => setLegalDoc(null)} />
        ) : uploadStep?.kind === "confirm" ? (
          <UploadPrivacyDialog error={uploadError} onClose={closeUpload} onOpenConsent={() => setLegalDoc(patientConsentDoc)} onConfirm={confirmUpload} />
        ) : uploadStep?.kind === "choose" ? (
          <UploadActionSheet error={uploadError} onClose={closeUpload} onPick={pickDemoReport} />
        ) : null}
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

function NavBar({ title, onBack, onProfile }: { title: string; onBack?: () => void; onProfile?: () => void }) {
  return (
    <div className="relative flex h-12 shrink-0 items-center justify-center border-b border-[#ececf0] bg-white px-3">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="absolute left-1 flex h-11 w-11 items-center justify-center rounded-full text-[#1f2430]"
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </button>
      ) : onProfile ? (
        <button
          type="button"
          onClick={onProfile}
          aria-label="个人中心"
          className="absolute left-1 flex h-11 w-11 items-center justify-center rounded-full text-[#4a5160]"
        >
          <UserRound size={20} strokeWidth={2} />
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

function ConfirmationView({
  missing,
  error,
  onOpenLegal,
  onConfirm,
  onContinue,
}: {
  missing: LegalConfirmation[]
  error: string | null
  onOpenLegal: (doc: LegalDoc) => void
  onConfirm: (type: LegalConfirmation) => void
  onContinue: () => void
}) {
  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-8">
      <h1 className="text-[22px] font-semibold text-ink">请逐项确认以下文件</h1>
      <p className="mt-2 text-[13px] leading-[1.7] text-slate">打开或关闭正文不算确认。仅需确认尚未确认的当前版本。</p>
      <div className="mt-6 divide-y divide-hairline overflow-hidden rounded-[16px] border border-hairline bg-white">
        {REQUIRED_DOCUMENTS.map(({ type, doc }) => (
          <div key={type} className="flex min-h-16 items-center justify-between gap-2 px-3">
            <button type="button" onClick={() => onOpenLegal(doc)} className="min-h-11 text-left text-[14px] font-medium text-edta-700">
              {doc.title}
            </button>
            {missing.includes(type) ? (
              <button type="button" aria-label={`确认《${doc.title}》`} onClick={() => onConfirm(type)} className="min-h-11 shrink-0 rounded-full border border-edta-700/20 px-3 text-[13px] font-semibold text-edta-700">
                确认
              </button>
            ) : (
              <span className="flex shrink-0 items-center gap-1 px-1 text-[12px] text-slate"><Check size={14} aria-hidden="true" />已确认</span>
            )}
          </div>
        ))}
      </div>
      <ActionError text={error} />
      <div className="mt-6">
        <AuthButton onClick={onContinue} disabled={missing.length > 0}>进入筛查</AuthButton>
      </div>
    </div>
  )
}

function ActionError({ text }: { text: string | null }) {
  return text ? <p role="alert" className="mt-3 text-[12.5px] leading-[1.6] text-venous">{text}</p> : null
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
  autoFocus,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  autoFocus?: boolean
}) {
  return (
    <button
      type="button"
      autoFocus={autoFocus}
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
          autoComplete="off"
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
  maxLength,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  maxLength?: number
  onChange: (value: string) => void
}) {
  return (
    <label className="flex items-center gap-3 px-4 py-3.5">
      <span className="w-14 shrink-0 text-[14px] text-slate">{label}</span>
      <input
        className="min-w-0 flex-1 rounded-sm bg-transparent text-right text-[15px] text-ink outline-none placeholder:text-[#b3aebd] focus-visible:ring-2 focus-visible:ring-edta-500/25"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={maxLength}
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

function LoginView({
  onRegister,
  onEnter,
  onOpenLegal,
}: {
  onRegister: () => void
  onEnter: (user: DemoUser) => void
  onOpenLegal: (doc: LegalDoc) => void
}) {
  const [certNo, setCertNo] = useState("")
  const [name, setName] = useState("")
  const [certError, setCertError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const canSubmit = certNo.length > 0 && name.trim().length > 0

  function submit() {
    if (!canSubmit) return
    setActionError(null)
    const error = loginCertError(certNo)
    setCertError(error)
    if (error) return
    try {
      const user = loginDemoCertificate(name.trim(), certNo)
      if (!user) {
        setActionError("姓名与证书编号未匹配已注册的演示账号。请核对后重试，或先注册。")
        return
      }
      onEnter(user)
    } catch {
      setActionError("无法读取演示账号或确认记录。请检查浏览器是否允许本地存储后重试。")
    }
  }

  function enterWechat() {
    setCertError(null)
    setActionError(null)
    try {
      onEnter(enterDemoWechat())
    } catch {
      setActionError("无法读取或建立微信演示身份。请检查浏览器是否允许本地存储后重试。")
    }
  }

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-10">
      <p className="font-mono text-[11px] tracking-[0.18em] text-edta-700">
        骨髓增生异常综合征 · MDS
      </p>
      <h1 className="mt-4 text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        MDS 风险辅助识别
      </h1>

      <div className="mt-10 space-y-7">
        <UnderlineField
          label="医师资格证书 / 执业证书编号"
          value={certNo}
          placeholder="请输入演示证书编号"
          error={certError}
          mono
          maxLength={27}
          onChange={(value) => {
            setCertNo(onlyDigits(value))
            setCertError(null)
            setActionError(null)
          }}
        >
          {certNo ? (
            <DigitRuler count={certNo.length} legalLengths={ALL_CERT_LENGTHS} />
          ) : null}
        </UnderlineField>

        <UnderlineField
          label="姓名"
          value={name}
          placeholder="请输入演示姓名"
          maxLength={50}
          onChange={(value) => { setName(value); setActionError(null) }}
        />
      </div>
      <ActionError text={actionError} />

      <div className="mt-7 space-y-2.5">
        <AuthButton onClick={submit} disabled={!canSubmit}>证书登录</AuthButton>
        <button type="button" onClick={enterWechat} className="min-h-11 w-full rounded-full border border-edta-700/25 bg-white text-[14px] font-semibold text-edta-700 active:bg-edta-050">
          微信演示入口
        </button>
        <p className="text-center text-[11.5px] leading-[1.6] text-slate">无需微信授权、证书注册或资质审核</p>
      </div>

      <button
        type="button"
        onClick={onRegister}
        className="mt-3 min-h-11 text-center text-[13px] text-slate"
      >
        还没有证书演示账号？
        <span className="font-semibold text-edta-700">立即注册</span>
      </button>

      <div className="mt-auto pt-6">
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
}: {
  onRegistered: (user: DemoUser) => void
  onOpenLegal: (doc: LegalDoc) => void
}) {
  const [name, setName] = useState("")
  const [hospital, setHospital] = useState("")
  const [department, setDepartment] = useState("")
  const [certType, setCertType] = useState<CertType>("qualification")
  const [certNo, setCertNo] = useState("")
  const [certError, setCertError] = useState<string | null>(null)
  const [agreed, setAgreed] = useState<Record<LegalConfirmation, boolean>>({ agreement: false, privacy: false, information: false })
  const [actionError, setActionError] = useState<string | null>(null)

  const rule = CERT_RULES[certType]
  const canSubmit = Boolean(name.trim() && hospital.trim() && department.trim() && certNo) &&
    REQUIRED_DOCUMENTS.every(({ type }) => agreed[type])

  function switchCertType(next: CertType) {
    setCertType(next)
    setCertError(certNo ? certLengthError(next, certNo) : null)
  }

  function submit() {
    if (!canSubmit) return
    setActionError(null)
    const error = certLengthError(certType, certNo)
    setCertError(error)
    if (error) return
    try {
      // The storage layer saves the account and all three confirmations atomically.
      const user = registerDemoCertificate({ name: name.trim(), hospital: hospital.trim(), department: department.trim(), certType, certNo })
      if (!user) {
        setCertError("该证书编号已注册，请直接登录")
        return
      }
      onRegistered(user)
    } catch {
      setActionError("无法保存演示账号和确认记录，未进入筛查。请检查浏览器是否允许本地存储后重试。")
    }
  }

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6">
      <p className="text-[12px] leading-[1.7] text-slate">
        请填写五项虚构资料以创建证书演示账号。证书编号填写一种即可，原型不审核资质。
      </p>

      <div className="mt-6 overflow-hidden rounded-[16px] border border-hairline bg-white">
        <ListRow
          label="姓名"
          value={name}
          placeholder="例如：演示医师"
          maxLength={50}
          onChange={setName}
        />
        <span className="ml-4 block h-px bg-hairline" />
        <ListRow
          label="医院"
          value={hospital}
          placeholder="例如：演示医院"
          maxLength={80}
          onChange={setHospital}
        />
        <span className="ml-4 block h-px bg-hairline" />
        <ListRow
          label="科室"
          value={department}
          placeholder="例如：演示科室"
          maxLength={50}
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

      <fieldset className="mt-6">
        <legend className="text-[13px] font-semibold text-ink">请分别勾选三份文件</legend>
        {REQUIRED_DOCUMENTS.map(({ type, doc }) => (
          <div key={type} className="flex items-center text-[13px]">
            <label className="flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 text-slate">
              <input
                type="checkbox"
                checked={agreed[type]}
                aria-label={`已阅读并${type === "information" ? "知悉" : type === "privacy" ? "确认" : "同意"}《${doc.title}》`}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  setAgreed((current) => ({ ...current, [type]: checked }))
                }}
                className="size-[17px] accent-edta-700"
              />
              已阅读并{type === "information" ? "知悉" : type === "privacy" ? "确认" : "同意"}
            </label>
            <button type="button" onClick={() => onOpenLegal(doc)} className="min-h-10 text-left text-edta-700">
              《{doc.title}》
            </button>
          </div>
        ))}
      </fieldset>
      <ActionError text={actionError} />

      <div className="mt-5">
        <AuthButton onClick={submit} disabled={!canSubmit}>
          注册并登录
        </AuthButton>
      </div>
    </div>
  )
}

function ProfileView({
  user,
  onOpenLegal,
  onLogOut,
}: {
  user: DemoUser
  onOpenLegal: (doc: LegalDoc) => void
  onLogOut: () => void
}) {
  const profileRows = user.source === "certificate"
    ? [
        { label: "姓名", value: user.name },
        { label: "医院", value: user.hospital },
        { label: "科室", value: user.department },
        { label: "证书类型", value: CERT_RULES[user.certType].label },
        { label: "证书编号", value: maskCertificate(user.certNo) },
      ]
    : [{ label: "身份来源", value: "微信演示身份" }]

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-5">
      <SectionTitle icon={<UserRound size={16} strokeWidth={2.2} />} text="已采集资料" />
      <dl className="mt-2.5 divide-y divide-hairline rounded-[12px] bg-white px-4">
        {profileRows.map(({ label, value }) => (
          <div key={label} className="flex min-h-12 items-center justify-between gap-3 py-2.5 text-[14px]">
            <dt className="shrink-0 font-medium text-ink">{label}</dt>
            <dd className="min-w-0 break-all text-right text-slate">{value}</dd>
          </div>
        ))}
      </dl>
      {user.source === "wechat" ? <p className="mt-2 px-1 text-[12px] leading-[1.65] text-slate">未采集微信昵称、头像或医师证书资料。</p> : null}

      <div className="mt-6">
        <SectionTitle icon={<Lock size={16} strokeWidth={2.2} />} text="协议与隐私" />
        <div className="mt-2.5 divide-y divide-hairline rounded-[12px] bg-white px-4">
          {REQUIRED_DOCUMENTS.map(({ type, doc }) => (
            <button key={type} type="button" onClick={() => onOpenLegal(doc)} className="flex min-h-12 w-full items-center gap-3 text-left text-[14px] font-medium text-ink">
              <FileText size={18} aria-hidden="true" className="shrink-0 text-slate" />
              {doc.title}
              <ChevronRight size={18} aria-hidden="true" className="ml-auto shrink-0 text-slate" />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-auto pt-10">
        <button
          type="button"
          onClick={onLogOut}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#ebccd3] bg-white text-[14px] font-semibold text-[#bd3d55] active:bg-[#fff5f7]"
        >
          <LogOut size={17} strokeWidth={2} />
          退出登录
        </button>
      </div>
    </div>
  )
}

const DURATION_OPTIONS = [
  { value: "matched", label: `达到（≥${DURATION_MONTHS}个月）` },
  { value: "unmatched", label: `未达到（＜${DURATION_MONTHS}个月）` },
  { value: "unknown", label: "不确定" },
] as const

function ReportView({
  options,
  onOptionsChange,
  hasReport,
  onRequestUpload,
  onRemoveReport,
  onContinue,
}: {
  options: ReportOptions
  onOptionsChange: (options: ReportOptions) => void
  hasReport: boolean
  onRequestUpload: () => void
  onRemoveReport: () => void
  onContinue: () => void
}) {
  return (
    <div className="cbc-scrollbar flex-1 overflow-y-auto px-4 pb-6 pt-4">
      <SectionTitle icon={<PencilLine size={16} strokeWidth={2.2} />} text="筛查信息" />
      <div className="mt-2.5 rounded-[12px] bg-white p-4">
        <p className="text-[13.5px] text-[#4a5160]">
          血细胞减少持续时间
          <span className="ml-1.5 text-[#e5484d]">*</span>
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {DURATION_OPTIONS.map((option) => (
            <OptionButton
              key={option.value}
              label={option.label}
              active={options.durationInput === option.value}
              onClick={() => onOptionsChange({ ...options, durationInput: option.value })}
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
              active={options.treatmentInput === option.value}
              onClick={() => onOptionsChange({ ...options, treatmentInput: options.treatmentInput === option.value ? "unselected" : option.value })}
            />
          ))}
        </div>
        <p className="mt-2 text-[11.5px] leading-[1.6] text-[#9aa1ae]">
          未选择时由系统按“未知”处理；未足疗程、未使用与未选择保留各自原始状态。
        </p>
      </div>

      <div className="mt-6">
        <SectionTitle icon={<SquareCheckBig size={16} strokeWidth={2.2} />} text="血常规报告" />
      </div>
      <div className="mt-2.5 rounded-[12px] bg-white p-3">
        {hasReport ? (
          <div className="rounded-[10px] bg-edta-050 p-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-white">
                <FileText size={22} strokeWidth={1.9} className="text-edta-700" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-ink">已选用虚构血常规报告</span>
                <span className="mt-0.5 block text-[11.5px] text-slate">仅保留本次的结构化演示数据</span>
              </span>
              <button
                type="button"
                aria-label="移除演示报告"
                onClick={onRemoveReport}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate"
              >
                <X size={16} strokeWidth={2.4} />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={onRequestUpload} className="min-h-11 rounded-[8px] border border-edta-700/20 bg-white text-[13px] font-medium text-edta-700">重新上传</button>
              <button type="button" onClick={onContinue} className="min-h-11 rounded-[8px] bg-edta-700 text-[13px] font-semibold text-white">继续核对</button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRequestUpload}
            className="flex w-full flex-col items-center rounded-[10px] bg-edta-050 py-8"
          >
            <Camera size={28} strokeWidth={1.7} className="text-edta-700" />
            <span className="mt-3 text-[14px] font-semibold text-edta-700">上传演示报告</span>
            <span className="mt-1.5 text-[11.5px] text-slate">仅使用虚构报告，不会访问设备文件</span>
          </button>
        )}
      </div>
    </div>
  )
}

function VerificationField({ field, label, error, children }: { field: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-[#e6e8ed] py-4 last:border-b-0">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(145px,auto)] items-center gap-4">
        <label htmlFor={`verification-${field}`} className="text-[13.5px] leading-[1.5] text-[#303542]">{label}</label>
        <div>{children}</div>
      </div>
      {error ? <p className="mt-2 text-right text-[11.5px] leading-[1.5] text-[#d03a52]" role="alert">{error}</p> : null}
    </div>
  )
}

function VerificationView({
  value,
  onChange,
  onEvaluate,
  onToast,
}: {
  value: ScreeningInput
  onChange: (next: ScreeningInput) => void
  onEvaluate: (input: ScreeningInput) => ScreeningEvaluationResult
  onToast: (text: string) => void
}) {
  const [errors, setErrors] = useState<ScreeningFieldErrors>({})
  const update = <K extends keyof ScreeningInput>(key: K, next: ScreeningInput[K]) => {
    onChange({ ...value, [key]: next })
    setErrors((current) => ({ ...current, [key]: undefined }))
  }
  const clear = () => {
    onChange({ referenceSex: "", hgbValue: "", hgbUnit: "g/L", ancValue: "", pltValue: "", durationInput: "", mcvValue: "", treatmentInput: "unselected", mcvReferenceLower: "" })
    setErrors({})
    onToast("已清空核对数据")
  }
  const submit = () => {
    const result = onEvaluate(value)
    if (result.kind === "blocked") {
      setErrors(result.errors)
      window.requestAnimationFrame(() => {
        const target = document.querySelector<HTMLElement>(`[data-field="${result.firstField}"]`)
        target?.focus()
        target?.scrollIntoView({ behavior: "smooth", block: "center" })
      })
      return
    }
    if (result.kind === "invalid") onToast(result.reason)
  }
  const controlClass = "min-h-11 w-full rounded-[9px] border border-[#d928d5] bg-white px-3 text-[14px] text-[#1f2430] outline-none focus:ring-2 focus:ring-[#c026d3]/15"

  return (
    <>
      <div className="cbc-scrollbar flex-1 overflow-y-auto px-4 pb-28 pt-4">
        <div className="flex gap-2.5 rounded-[10px] bg-[#fdf2fb] px-3 py-3 text-[12px] leading-[1.65] text-[#b328bd]">
          <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#e6ad26]" />
          <span>以下指标来自虚构报告。可修改演示数值体验对照流程，请勿录入真实报告数据。</span>
        </div>
        <div className="mt-4 rounded-[12px] bg-white px-3 shadow-[0_4px_18px_rgba(31,36,48,0.04)]">
          <VerificationField field="referenceSex" label="性别（用于指标参考）" error={errors.referenceSex}>
            <select id="verification-referenceSex" data-field="referenceSex" value={value.referenceSex} onChange={(event)=>update("referenceSex",event.target.value as ReferenceSex | "")} className={controlClass}>
              <option value="">请选择</option><option value="male">男</option><option value="female">女</option>
            </select>
          </VerificationField>
          <VerificationField field="hgbValue" label="血红蛋白 HGB" error={errors.hgbValue}>
            <div className="grid grid-cols-[1fr_70px] gap-2">
              <input id="verification-hgbValue" data-field="hgbValue" inputMode="decimal" value={value.hgbValue} onChange={(event)=>update("hgbValue",event.target.value)} className={controlClass}/>
              <select aria-label="HGB单位" value={value.hgbUnit} onChange={(event)=>update("hgbUnit",event.target.value as ScreeningInput["hgbUnit"])} className={controlClass}><option>g/L</option><option>g/dL</option></select>
            </div>
          </VerificationField>
          <VerificationField field="ancValue" label="中性粒细胞绝对计数 ANC" error={errors.ancValue}>
            <div className="flex items-center gap-2"><input id="verification-ancValue" data-field="ancValue" inputMode="decimal" value={value.ancValue} onChange={(event)=>update("ancValue",event.target.value)} className={controlClass}/><span className="shrink-0 text-[11px] text-[#69707d]">×10⁹/L</span></div>
          </VerificationField>
          <VerificationField field="pltValue" label="血小板计数 PLT" error={errors.pltValue}>
            <div className="flex items-center gap-2"><input id="verification-pltValue" data-field="pltValue" inputMode="decimal" value={value.pltValue} onChange={(event)=>update("pltValue",event.target.value)} className={controlClass}/><span className="shrink-0 text-[11px] text-[#69707d]">×10⁹/L</span></div>
          </VerificationField>
          <VerificationField field="durationInput" label="血细胞减少持续时间" error={errors.durationInput}>
            <select id="verification-durationInput" data-field="durationInput" value={value.durationInput} onChange={(event)=>update("durationInput",event.target.value as DurationInput | "")} className={controlClass}>
              <option value="">请选择</option>{DURATION_OPTIONS.map((option)=><option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </VerificationField>
          <VerificationField field="mcvValue" label="平均红细胞体积 MCV" error={errors.mcvValue}>
            <div className="flex items-center gap-2"><input id="verification-mcvValue" data-field="mcvValue" inputMode="decimal" value={value.mcvValue} onChange={(event)=>update("mcvValue",event.target.value)} className={controlClass}/><span className="w-7 shrink-0 text-[12px] text-[#69707d]">fL</span></div>
          </VerificationField>
          <VerificationField field="treatmentInput" label="B12 / 叶酸 / 铁剂治疗情况">
            <select id="verification-treatmentInput" value={value.treatmentInput} onChange={(event)=>update("treatmentInput",event.target.value as TreatmentInput)} className={controlClass}>
              <option value="unselected">未选择</option>{TREATMENT_OPTIONS.map((option)=><option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </VerificationField>
          <VerificationField field="mcvReferenceLower" label="MCV报告参考下限" error={errors.mcvReferenceLower}>
            <div className="flex items-center gap-2"><input id="verification-mcvReferenceLower" data-field="mcvReferenceLower" inputMode="decimal" placeholder={String(DEFAULT_SCREENING_VALUES.mcv)} value={value.mcvReferenceLower} onChange={(event)=>update("mcvReferenceLower",event.target.value)} className={controlClass}/><span className="w-7 shrink-0 text-[12px] text-[#69707d]">fL</span></div>
          </VerificationField>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={clear} className="flex min-h-11 items-center gap-1.5 rounded-full border border-[#d928d5] bg-white px-4 text-[13px] font-medium text-[#b424bd]"><RotateCcw size={15}/>清空重填</button>
        </div>
      </div>
      <div className="shrink-0 border-t border-[#ececf0] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3.5">
        <PrimaryButton onClick={submit}>生成评估结果 <ChevronRight size={18}/></PrimaryButton>
      </div>
    </>
  )
}

function ResultView({ evaluation, onReset, onToast }: { evaluation: ScreeningEvaluation; onReset: () => void; onToast: (text: string) => void }) {
  const { input, states, standardValues } = evaluation
  const presentation = resolveResultPresentation(evaluation.scenarioId, input.durationInput as DurationInput, input.treatmentInput)
  const variables = {
    durationThreshold: String(DEFAULT_SCREENING_VALUES.durationMonths),
    hgbValue: `${input.hgbValue} ${input.hgbUnit}`,
    ancValue: `${input.ancValue}×10⁹/L`,
    pltValue: `${input.pltValue}×10⁹/L`,
    mcvValue: input.mcvValue || "—",
    mcvThresholdSource: `${evaluation.mcvThresholdSource} ${evaluation.mcvThreshold} fL`,
    treatmentWeeks: String(DEFAULT_SCREENING_VALUES.treatmentWeeks),
    treatmentStatus: treatmentInputLabel(input.treatmentInput),
    abnormalIndicators: evaluation.abnormalIndicators.join("、") || "无",
  }
  const tone = (state: string) => state === "符合" || state === "降低" ? "matched" : state === "未知" ? "unknown" : "unmatched"
  const sexThreshold = input.referenceSex === "male" ? DEFAULT_SCREENING_VALUES.maleHgb : DEFAULT_SCREENING_VALUES.femaleHgb
  const hgbResult = input.hgbUnit === "g/dL" ? `${input.hgbValue} g/dL（标准值${Number(standardValues.hgb.toFixed(1))}g/L）` : `${input.hgbValue} g/L`
  const rows: ResultDisplayRow[] = [
    { id: "hgb", label: "血红蛋白（HGB）", result: hgbResult, reference: `${states.hgb} · ${input.referenceSex === "male" ? "男性" : "女性"}＜${sexThreshold}g/L`, tone: tone(states.hgb) },
    { id: "anc", label: "中性粒细胞绝对计数（ANC）", result: `${input.ancValue}×10⁹/L`, reference: `${states.anc} · ＜${DEFAULT_SCREENING_VALUES.anc}×10⁹/L`, tone: tone(states.anc) },
    { id: "plt", label: "血小板计数（PLT）", result: `${input.pltValue}×10⁹/L`, reference: `${states.plt} · ＜${DEFAULT_SCREENING_VALUES.plt}×10⁹/L`, tone: tone(states.plt) },
    { id: "duration", label: "血细胞减少持续时间", result: DURATION_OPTIONS.find((option)=>option.value===input.durationInput)?.label ?? "不确定", reference: `${states.duration} · 持续≥${DEFAULT_SCREENING_VALUES.durationMonths}个月`, tone: tone(states.duration) },
    { id: "mcv", label: "平均红细胞体积（MCV）", result: input.mcvValue ? `${input.mcvValue} fL` : "未填写", reference: `${states.mcv} · MCV≥${evaluation.mcvThreshold}fL（${evaluation.mcvThresholdSource}）`, tone: tone(states.mcv) },
    { id: "treatment", label: "B12 / 叶酸 / 铁剂治疗", result: treatmentInputLabel(input.treatmentInput), reference: `${states.treatment} · 经${DEFAULT_SCREENING_VALUES.treatmentWeeks}周治疗后贫血未改善`, tone: tone(states.treatment) },
  ]
  const visibleRows = evaluation.scenarioId === 12 ? rows.slice(0,3) : evaluation.scenarioId >= 10 ? rows.slice(0,4) : rows

  return <ResultDisplay
    description="本次报告数据及指南参考条件对照如下："
    indicatorTitle="主要指标对照"
    columnLabels={{ indicator: "指标", result: "报告结果", reference: "指南参考条件" }}
    tableNote="*当前为原型演示，使用默认参考阈值；正式结果应使用筛查生成时的配置版本。"
    rows={visibleRows}
    evidenceTitle="根据指标对照"
    evidence={presentation.evidence.map((item) => ({ ...item, text: renderResultTemplate(item.text, variables) }))}
    summary={renderResultTemplate(presentation.summary, variables)}
    references={USER_RESULT_REFERENCES}
    disclaimer={USER_RESULT_DISCLAIMER}
    showPath={presentation.showPath}
    onPath={() => onToast("原型暂未接入诊疗路径详情")}
    onReset={onReset}
  />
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

function UploadPrivacyDialog({
  error,
  onClose,
  onOpenConsent,
  onConfirm,
}: {
  error: string | null
  onClose: () => void
  onOpenConsent: () => void
  onConfirm: () => void
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#111827]/40 px-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-privacy-title"
        onKeyDown={(event) => { if (event.key === "Escape") onClose() }}
        className="max-h-[calc(100svh-24px)] w-full overflow-y-auto rounded-[14px] bg-white p-5 shadow-[0_18px_40px_rgba(0,0,0,0.24)] duration-200 animate-in fade-in zoom-in-95"
      >
        <div className="flex flex-col items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf2fb]">
            <ShieldCheck size={20} strokeWidth={2.1} className="text-[#c026d3]" />
          </span>
          <h2 id="upload-privacy-title" className="mt-2.5 text-[16px] font-semibold text-[#1f2430]">
            上传前请确认
          </h2>
        </div>

        <p className="mt-3 text-[12.5px] leading-[1.75] text-[#4a5160]">{UPLOAD_PRIVACY_NOTICE}</p>
        <button type="button" onClick={onOpenConsent} className="mt-1 min-h-11 text-[13px] font-medium text-edta-700">
          查看《{patientConsentDoc.title}》
        </button>
        <p className="rounded-[8px] bg-edta-050 px-2.5 py-2 text-[12px] leading-[1.65] text-edta-700">
          本次仅演示确认流程，不会读取真实报告。
        </p>
        <ActionError text={error} />

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="min-h-11 rounded-full border border-[#e8eaef] px-2 text-[14px] font-medium text-[#4a5160]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 rounded-full bg-[#c026d3] px-2 text-[14px] font-semibold text-white active:bg-[#a81cb8]"
          >
            确认并上传
          </button>
        </div>
      </div>
    </div>
  )
}

function UploadActionSheet({
  error,
  onClose,
  onPick,
}: {
  error: string | null
  onClose: () => void
  onPick: () => void
}) {
  return (
    <div
      className="absolute inset-0 z-50 flex items-end bg-[#111827]/36"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-source-title"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === "Escape") onClose() }}
        className="max-h-[calc(100svh-24px)] w-full overflow-y-auto rounded-t-[24px] bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2.5 duration-200 animate-in slide-in-from-bottom"
      >
        <span className="mx-auto block h-1 w-10 rounded-full bg-[#d9dde5]" />
        <h2 id="upload-source-title" className="mt-3 text-center text-[15px] font-semibold text-ink">选择上传演示方式</h2>
        <p className="mt-1.5 text-center text-[12px] leading-[1.65] text-slate">任一方式都只选用虚构报告，不会打开相机、相册或文件。</p>
        <div className="mt-2.5 divide-y divide-[#f0f1f4]">
          <button
            type="button"
            onClick={onPick}
            className="flex w-full items-center gap-3 py-3.5 text-left"
          >
            <Camera size={19} strokeWidth={2} className="text-edta-700" />
            <span className="text-[15px] text-ink">拍照（演示）</span>
          </button>
          <button
            type="button"
            onClick={onPick}
            className="flex w-full items-center gap-3 py-3.5 text-left"
          >
            <ImageIcon size={19} strokeWidth={2} className="text-edta-700" />
            <span className="text-[15px] text-ink">从相册选择（演示）</span>
          </button>
        </div>
        <ActionError text={error} />
        <button
          type="button"
          autoFocus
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
  doc: LegalDoc
  onClose: () => void
}) {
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
        onKeyDown={(event) => { if (event.key === "Escape") onClose() }}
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
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-white to-transparent"
          />
          <div tabIndex={0} className="cbc-scrollbar flex-1 overflow-y-auto px-6 pb-4 pt-1">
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
          <AuthButton autoFocus onClick={onClose}>关闭正文</AuthButton>
        </div>
      </div>
    </div>
  )
}
