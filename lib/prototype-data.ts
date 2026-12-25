export type CertificateInput = {
  name: string
  hospital: string
  department: string
  certType: "qualification" | "practice"
  certNo: string
}

type DemoIdentity = { id: string; createdAt: string }
export type DemoUser = (DemoIdentity & CertificateInput & { source: "certificate" }) | (DemoIdentity & { source: "wechat" })
export type LegalConfirmation = "agreement" | "privacy" | "information"
export type ComplianceEvent = {
  id: string
  userId: string
  source: DemoUser["source"]
  confirmedAt: string
} & ({ type: LegalConfirmation; version: string } | { type: "patient-consent" })
export type DemoComplianceFilters = { start: string; end: string; query: string; source: string; type: string }
export type DemoExportAudit = {
  id: string
  actor: string
  at: string
  filters: DemoComplianceFilters
  rowCount: number
  outcome: "success" | "failed"
}

type DemoData = { users: DemoUser[]; events: ComplianceEvent[]; exports: DemoExportAudit[] }
export const DEMO_STORAGE_KEY = "cbc-mds:compliance-demo:v1"
const DEMO_DOCUMENT_VERSIONS: Record<LegalConfirmation, string> = {
  agreement: "演示版 1.0",
  privacy: "演示版 1.0",
  information: "演示版 1.0",
}
const legalTypes: LegalConfirmation[] = ["agreement", "privacy", "information"]
const emptyData = (): DemoData => ({ users: [], events: [], exports: [] })

export function readDemoData(): DemoData {
  if (typeof window === "undefined") return emptyData()
  const value = window.localStorage.getItem(DEMO_STORAGE_KEY)
  if (!value) return emptyData()
  const data: Partial<DemoData> | null = JSON.parse(value)
  if (!data || !Array.isArray(data.users) || !Array.isArray(data.events) || !Array.isArray(data.exports)) {
    throw new Error("演示资料无法读取")
  }
  return { users: data.users, events: data.events, exports: data.exports }
}

function writeDemoData(data: DemoData) {
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data))
  window.dispatchEvent(new StorageEvent("storage", { key: DEMO_STORAGE_KEY }))
}

function createEvent(user: DemoUser, type: ComplianceEvent["type"], confirmedAt = new Date().toISOString()): ComplianceEvent {
  const event = { id: crypto.randomUUID(), userId: user.id, source: user.source, confirmedAt }
  return type === "patient-consent" ? { ...event, type } : { ...event, type, version: DEMO_DOCUMENT_VERSIONS[type] }
}

function containsConfirmation(data: DemoData, userId: string, type: LegalConfirmation) {
  return data.events.some(event => event.userId === userId && event.type === type && event.version === DEMO_DOCUMENT_VERSIONS[type])
}

export function registerDemoCertificate(input: CertificateInput): DemoUser | null {
  const data = readDemoData()
  const certNo = input.certNo.trim()
  if (data.users.some(user => user.source === "certificate" && user.certNo === certNo)) return null
  const createdAt = new Date().toISOString()
  const user: DemoUser = {
    id: `CBC-${crypto.randomUUID()}`,
    createdAt,
    source: "certificate",
    name: input.name.trim(),
    hospital: input.hospital.trim(),
    department: input.department.trim(),
    certType: input.certType,
    certNo,
  }
  writeDemoData({ ...data, users: [...data.users, user], events: [...data.events, ...legalTypes.map(type => createEvent(user, type, createdAt))] })
  return user
}

export function loginDemoCertificate(name: string, certNo: string): DemoUser | null {
  return readDemoData().users.find(user => user.source === "certificate" && user.name === name.trim() && user.certNo === certNo.trim()) ?? null
}

export function enterDemoWechat(): DemoUser {
  const data = readDemoData()
  const existing = data.users.find(user => user.source === "wechat")
  if (existing) return existing
  const user: DemoUser = { id: `WX-${crypto.randomUUID()}`, source: "wechat", createdAt: new Date().toISOString() }
  writeDemoData({ ...data, users: [...data.users, user] })
  return user
}

export function hasDemoConfirmation(userId: string, type: LegalConfirmation) {
  return containsConfirmation(readDemoData(), userId, type)
}

export function confirmDemoDocument(user: DemoUser, type: LegalConfirmation) {
  const data = readDemoData()
  if (!containsConfirmation(data, user.id, type)) {
    writeDemoData({ ...data, events: [...data.events, createEvent(user, type)] })
  }
}

export function startDemoUpload(user: DemoUser) {
  const data = readDemoData()
  if (!legalTypes.every(type => containsConfirmation(data, user.id, type))) throw new Error("请先完成使用前确认")
  writeDemoData({ ...data, events: [...data.events, createEvent(user, "patient-consent")] })
}

export function recordDemoExport(input: Omit<DemoExportAudit, "id" | "at">) {
  const data = readDemoData()
  writeDemoData({ ...data, exports: [...data.exports, { ...input, id: crypto.randomUUID(), at: new Date().toISOString() }] })
}

export function maskCertificate(certNo: string) {
  return certNo.length <= 4 ? "•".repeat(certNo.length) : `${"•".repeat(certNo.length - 4)}${certNo.slice(-4)}`
}
