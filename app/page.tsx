"use client"

import { useEffect, useRef, useState } from "react"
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
  privacyPolicy,
  userAgreement,
  type LegalDoc,
} from "./legal-text"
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

type AppView = "login" | "register" | "report" | "profile" | "verification" | "result"
type CertType = "qualification" | "practice"
type UserProfile = {
  name: string
  certType: CertType
  certNo: string
}
type VisibleTreatmentInput = Exclude<TreatmentInput, "unselected">
type ReportDraft = {
  referenceSex: ReferenceSex | null
  duration: DurationInput | null
  treatment: VisibleTreatmentInput | null
  fileName: string | null
}

const EMPTY_REPORT_DRAFT: ReportDraft = { referenceSex: null, duration: null, treatment: null, fileName: null }
const PRIVACY_NOTICE_STORAGE_KEY = "cbc-mds:privacy-notice:v1"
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

function certTypeFromNumber(value: string): CertType {
  return CERT_RULES.qualification.lengths.includes(value.length) ? "qualification" : "practice"
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, "")
}

function createMockScreeningInput(draft: ReportDraft): ScreeningInput {
  return {
    referenceSex: draft.referenceSex ?? "",
    hgbValue: "108",
    hgbUnit: "g/L",
    ancValue: "1.2",
    pltValue: "120",
    durationInput: draft.duration ?? "",
    mcvValue: "85",
    treatmentInput: draft.treatment ?? "unselected",
    mcvReferenceLower: String(DEFAULT_SCREENING_VALUES.mcv),
  }
}

export default function Page() {
  const [view, setView] = useState<AppView>("login")
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null)
  const [registeredCertNos, setRegisteredCertNos] = useState<string[]>([])
  const [privacyNoticeState, setPrivacyNoticeState] = useState<"checking" | "required" | "acknowledged">("checking")
  const [toast, setToast] = useState<string | null>(null)
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null)
  const [reportDraft, setReportDraft] = useState<ReportDraft>(EMPTY_REPORT_DRAFT)
  const [verificationDraft, setVerificationDraft] = useState<ScreeningInput | null>(null)
  const [evaluation, setEvaluation] = useState<ScreeningEvaluation | null>(null)

  useEffect(() => {
    try {
      setPrivacyNoticeState(window.localStorage.getItem(PRIVACY_NOTICE_STORAGE_KEY) === "acknowledged" ? "acknowledged" : "required")
    } catch {
      setPrivacyNoticeState("required")
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(timer)
  }, [toast])

  const navTitle: Record<AppView, string> = {
    login: "登录",
    register: "注册",
    report: "新增筛查",
    profile: "个人中心",
    verification: "数据核对",
    result: "MDS指南指标对照结果",
  }

  const completeLogin = (profile: UserProfile) => {
    setCurrentUser(profile)
    setView("report")
  }

  const completeRegistration = (profile: UserProfile) => {
    if (registeredCertNos.includes(profile.certNo)) return false
    setRegisteredCertNos((current) => [...current, profile.certNo])
    completeLogin(profile)
    return true
  }

  const acknowledgePrivacyNotice = () => {
    try {
      window.localStorage.setItem(PRIVACY_NOTICE_STORAGE_KEY, "acknowledged")
    } catch {
      // The current session still continues when browser storage is unavailable.
    }
    setPrivacyNoticeState("acknowledged")
  }

  const openRecognizedReport = (nextDraft: ReportDraft) => {
    setReportDraft(nextDraft)
    setVerificationDraft(createMockScreeningInput(nextDraft))
    setEvaluation(null)
    setView("verification")
  }

  const continueVerification = () => {
    setVerificationDraft((current) => current ?? createMockScreeningInput(reportDraft))
    setEvaluation(null)
    setView("verification")
  }

  const evaluateVerifiedData = (input: ScreeningInput): ScreeningEvaluationResult => {
    const result = evaluateScreening(input)
    if (result.kind === "ready") {
      setVerificationDraft({ ...input })
      setEvaluation(result.evaluation)
      setView("result")
    }
    return result
  }

  const resetScreening = () => {
    setReportDraft(EMPTY_REPORT_DRAFT)
    setVerificationDraft(null)
    setEvaluation(null)
    setView("report")
  }

  const logOut = () => {
    setCurrentUser(null)
    setReportDraft(EMPTY_REPORT_DRAFT)
    setVerificationDraft(null)
    setEvaluation(null)
    setLegalDoc(null)
    setView("login")
    setToast("已退出登录")
  }

  const onBack = view === "register"
    ? () => setView("login")
    : view === "profile"
      ? () => setView("report")
      : view === "verification"
        ? () => setView("report")
        : view === "result"
          ? () => setView("verification")
          : undefined

  const businessPage = ["report", "profile", "verification", "result"].includes(view)

  return (
    <div className="flex min-h-[100svh] items-center justify-center md:py-4">
      <div
        className={`relative mx-auto flex min-h-[100svh] w-full max-w-[375px] flex-col overflow-hidden md:min-h-[812px] md:rounded-[28px] md:shadow-[0_18px_70px_rgba(31,36,48,0.16)] ${businessPage ? "bg-[#f5f6f8]" : "cbc-auth-canvas"}`}
      >
        <StatusBar />
        <NavBar
          title={navTitle[view]}
          onBack={onBack}
          onProfile={view === "report" ? () => setView("profile") : undefined}
        />

        {view === "login" ? (
          <LoginView onRegister={() => setView("register")} onLoggedIn={completeLogin} onOpenLegal={setLegalDoc} onToast={setToast} />
        ) : view === "register" ? (
          <RegisterView onRegistered={completeRegistration} onOpenLegal={setLegalDoc} onToast={setToast} />
        ) : view === "report" ? (
          <ReportView draft={reportDraft} setDraft={setReportDraft} onToast={setToast} onReportSelected={openRecognizedReport} onContinue={continueVerification} />
        ) : view === "profile" && currentUser ? (
          <ProfileView user={currentUser} onOpenLegal={setLegalDoc} onLogOut={logOut} />
        ) : view === "verification" && verificationDraft ? (
          <VerificationView value={verificationDraft} onChange={(next) => {
            setVerificationDraft(next)
            setEvaluation(null)
            setReportDraft((current) => ({ ...current, referenceSex: next.referenceSex || null, duration: next.durationInput || null, treatment: next.treatmentInput === "unselected" ? null : next.treatmentInput }))
          }} onEvaluate={evaluateVerifiedData} onToast={setToast} />
        ) : view === "result" && evaluation ? (
          <ResultView evaluation={evaluation} onReset={resetScreening} onToast={setToast} />
        ) : (
          <ReportView draft={reportDraft} setDraft={setReportDraft} onToast={setToast} onReportSelected={openRecognizedReport} onContinue={continueVerification} />
        )}

        {privacyNoticeState === "checking" ? (
          <div className="absolute inset-0 z-[80] bg-white" aria-label="正在加载隐私设置" />
        ) : null}
        <PrivacyNoticeDialog open={privacyNoticeState === "required"} onOpenPolicy={() => setLegalDoc(privacyPolicy)} onConfirm={acknowledgePrivacyNotice} />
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

function PrivacyNoticeDialog({
  open,
  onOpenPolicy,
  onConfirm,
}: {
  open: boolean
  onOpenPolicy: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#111827]/40 px-7">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-notice-title"
        className="w-full rounded-[16px] bg-white p-5 shadow-[0_18px_40px_rgba(0,0,0,0.24)] duration-200 animate-in fade-in zoom-in-95"
      >
        <div className="flex flex-col items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf2fb]">
            <ShieldCheck size={20} strokeWidth={2.1} className="text-[#c026d3]" />
          </span>
          <h2 id="privacy-notice-title" className="mt-2.5 text-[16px] font-semibold text-[#1f2430]">
            隐私政策提示
          </h2>
        </div>

        <p className="mt-3 text-[12.5px] leading-[1.75] text-[#4a5160]">
          欢迎使用 CBC-MDS 辅助筛查。我们重视您的隐私保护，请在使用前阅读并了解
          <button type="button" onClick={onOpenPolicy} className="text-[#c026d3]">
            《隐私政策》
          </button>
          。
        </p>

        <div className="mt-5">
          <AuthButton onClick={onConfirm}>我已知悉并继续</AuthButton>
        </div>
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
  onLoggedIn,
  onOpenLegal,
  onToast,
}: {
  onRegister: () => void
  onLoggedIn: (profile: UserProfile) => void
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
    onLoggedIn({ name: name.trim(), certType: certTypeFromNumber(certNo), certNo })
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
          maxLength={50}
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
  onRegistered: (profile: UserProfile) => boolean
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
    if (!onRegistered({ name: name.trim(), certType, certNo })) {
      const duplicateMessage = "该证书编号已注册，请直接登录"
      setCertError(duplicateMessage)
      onToast(duplicateMessage)
      return
    }
    onToast("注册成功")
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
          maxLength={50}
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

function ProfileView({
  user,
  onOpenLegal,
  onLogOut,
}: {
  user: UserProfile
  onOpenLegal: (doc: LegalDoc) => void
  onLogOut: () => void
}) {
  const certificateLabel = user.certType === "qualification" ? "资格证" : "执业证"
  const cardClass = "flex min-h-[72px] w-full items-center rounded-[12px] bg-white px-4 shadow-[0_4px_18px_rgba(31,36,48,0.05)]"

  return (
    <div className="cbc-scrollbar flex flex-1 flex-col overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-5">
      <div className={`${cardClass} gap-3`}>
        <UserRound size={21} strokeWidth={1.9} className="shrink-0 text-[#718096]" />
        <span className="text-[15px] font-semibold text-[#1f2430]">姓名</span>
        <span className="ml-auto text-[14px] text-[#8b95a7]">{user.name}</span>
      </div>

      <div className={`${cardClass} mt-3 gap-3`}>
        <SquareCheckBig size={20} strokeWidth={1.9} className="shrink-0 text-[#718096]" />
        <span className="text-[15px] font-semibold text-[#1f2430]">{certificateLabel}</span>
        <span className="ml-auto min-w-0 break-all text-right font-mono text-[13px] tracking-[0.02em] text-[#8b95a7]">
          {user.certNo}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onOpenLegal(privacyPolicy)}
        className={`${cardClass} mt-3 gap-3 text-left`}
      >
        <Lock size={20} strokeWidth={1.9} className="shrink-0 text-[#718096]" />
        <span className="text-[15px] font-semibold text-[#1f2430]">隐私政策</span>
        <ChevronRight size={18} strokeWidth={2} className="ml-auto shrink-0 text-[#9aa3b2]" />
      </button>

      <button
        type="button"
        onClick={() => onOpenLegal(userAgreement)}
        className={`${cardClass} mt-3 gap-3 text-left`}
      >
        <FileText size={20} strokeWidth={1.9} className="shrink-0 text-[#718096]" />
        <span className="text-[15px] font-semibold text-[#1f2430]">用户协议</span>
        <ChevronRight size={18} strokeWidth={2} className="ml-auto shrink-0 text-[#9aa3b2]" />
      </button>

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
  draft,
  setDraft,
  onToast,
  onReportSelected,
  onContinue,
}: {
  draft: ReportDraft
  setDraft: React.Dispatch<React.SetStateAction<ReportDraft>>
  onToast: (text: string) => void
  onReportSelected: (draft: ReportDraft) => void
  onContinue: () => void
}) {
  const { duration, treatment, fileName } = draft
  const setDuration = (value: DurationInput) => setDraft((current) => ({ ...current, duration: value }))
  const setTreatment = (update: (current: VisibleTreatmentInput | null) => VisibleTreatmentInput | null) => setDraft((current) => ({ ...current, treatment: update(current.treatment) }))
  const setFileName = (value: string | null) => setDraft((current) => ({ ...current, fileName: value }))
  const [uploadNoticeOpen, setUploadNoticeOpen] = useState(false)
  const [actionSheetOpen, setActionSheetOpen] = useState(false)
  const uploadSeq = useRef(1)

  function requestUpload() {
    setUploadNoticeOpen(true)
  }

  function pickImage(source: "camera" | "album") {
    setActionSheetOpen(false)
    const seq = String(uploadSeq.current++).padStart(2, "0")
    const nextDraft = { ...draft, fileName: `${source === "camera" ? "拍照" : "相册"}_血常规报告_${seq}.jpg` }
    setDraft(nextDraft)
    onToast("报告单已上传，请核对识别数据")
    onReportSelected(nextDraft)
  }

  return (
    <>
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
                  onClick={() => setFileName(null)}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f2430]/8 text-[#4a5160]"
                >
                  <X size={13} strokeWidth={2.6} />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={requestUpload} className="min-h-11 rounded-[8px] border border-[#f0abfc] bg-white text-[13px] font-medium text-[#c026d3]">重新上传</button>
                <button type="button" onClick={onContinue} className="min-h-11 rounded-[8px] bg-[#c026d3] text-[13px] font-semibold text-white">继续核对</button>
              </div>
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
            请上传字迹清晰、包含 HGB、ANC、PLT 的报告；选择报告后将直接进入数据核对页。
          </p>

          <p className="mt-2 flex items-start gap-1.5 px-1 text-[11.5px] leading-[1.65] text-[#9aa1ae]">
            <ShieldCheck size={13} strokeWidth={2.2} className="mt-[2px] shrink-0" />
            <span>请仅上传已完成匿名化处理的报告数据</span>
          </p>
        </div>
      </div>

      <UploadPrivacyDialog
        open={uploadNoticeOpen}
        onClose={() => setUploadNoticeOpen(false)}
        onConfirm={() => {
          setUploadNoticeOpen(false)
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
          <span>以下为模拟识别的指标数据，请核对并按报告实际结果修改。</span>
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
  open,
  onClose,
  onConfirm,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#111827]/40 px-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-privacy-title"
        className="w-full rounded-[14px] bg-white p-5 shadow-[0_18px_40px_rgba(0,0,0,0.24)] duration-200 animate-in fade-in zoom-in-95"
      >
        <div className="flex flex-col items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf2fb]">
            <ShieldCheck size={20} strokeWidth={2.1} className="text-[#c026d3]" />
          </span>
          <h2 id="upload-privacy-title" className="mt-2.5 text-[16px] font-semibold text-[#1f2430]">
            上传前请确认
          </h2>
        </div>

        <p className="mt-3 max-h-[300px] overflow-y-auto text-[12.5px] leading-[1.75] text-[#4a5160]">
          {UPLOAD_PRIVACY_NOTICE}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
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
