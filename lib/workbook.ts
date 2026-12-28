export type WorkbookCell = string | number | null | { percent: number }
export type WorkbookSheet = { name: string; rows: readonly (readonly WorkbookCell[])[] }

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const SHEET_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
const PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
const CONTENT_NS = "http://schemas.openxmlformats.org/package/2006/content-types"
const EXCEL_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

function xmlText(value: string) {
  if (value.length > 32_767) throw new RangeError("XLSX cell limit exceeded")
  return value.replace(/_x[\da-f]{4}_/gi, (match) => `_x005F_${match.slice(1)}`)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "\ufffd")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\r/g, "&#13;")
}

function columnName(index: number) {
  let name = ""
  for (let col = index + 1; col > 0; col = Math.floor((col - 1) / 26)) {
    name = String.fromCharCode(65 + (col - 1) % 26) + name
  }
  return name
}

function worksheet(rows: WorkbookSheet["rows"]) {
  if (rows.length > 1_048_576) throw new RangeError("XLSX row limit exceeded")
  const sheetRows = rows.map((cells, index) => {
    if (cells.length > 16_384) throw new RangeError("XLSX column limit exceeded")
    const row = index + 1
    return `<row r="${row}">${cells.map((value, col) => {
      if (value === null) return ""
      const ref = `${columnName(col)}${row}`
      if (typeof value === "string") return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`
      const numeric = typeof value === "number" ? value : value.percent
      if (!Number.isFinite(numeric)) throw new RangeError("Invalid XLSX number")
      return `<c r="${ref}"${typeof value === "object" ? ' s="1"' : ""}><v>${numeric}</v></c>`
    }).join("")}</row>`
  })
  return `${XML}<worksheet xmlns="${SHEET_NS}"><sheetData>${sheetRows.join("")}</sheetData></worksheet>`
}

export function createWorkbook(sheets: readonly WorkbookSheet[]): Blob {
  const sheetEntries = sheets.map(({ name, rows }, index) => ({ name: xmlText(name), rows, id: index + 1 }))
  const types = sheetEntries.map(({ id }) => `<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")
  const names = sheetEntries.map(({ name, id }) => `<sheet name="${name}" sheetId="${id}" r:id="rId${id}"/>`).join("")
  const rels = sheetEntries.map(({ id }) => `<Relationship Id="rId${id}" Type="${REL_NS}/worksheet" Target="worksheets/sheet${id}.xml"/>`).join("")
  return storeZip([
    ["[Content_Types].xml", `${XML}<Types xmlns="${CONTENT_NS}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${types}</Types>`],
    ["_rels/.rels", `${XML}<Relationships xmlns="${PACKAGE_REL_NS}"><Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${XML}<workbook xmlns="${SHEET_NS}" xmlns:r="${REL_NS}"><sheets>${names}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${XML}<Relationships xmlns="${PACKAGE_REL_NS}">${rels}<Relationship Id="rId${sheets.length + 1}" Type="${REL_NS}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${XML}<styleSheet xmlns="${SHEET_NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheetEntries.map(({ rows, id }): [string, string] => [`xl/worksheets/sheet${id}.xml`, worksheet(rows)]),
  ])
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  for (let bit = 0; bit < 8; bit++) index = (index >>> 1) ^ (index & 1 ? 0xedb88320 : 0)
  return index
})

function storeZip(files: [string, string][]): Blob {
  const encoder = new TextEncoder()
  const localParts: BlobPart[] = []
  const directory: ArrayBuffer[] = []
  let offset = 0
  let directorySize = 0

  for (const [path, text] of files) {
    const name = encoder.encode(path)
    const data = encoder.encode(text)
    let crc = 0xffffffff
    for (const byte of data) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]
    crc ^= 0xffffffff

    const local = new DataView(new ArrayBuffer(30 + name.length))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(12, 0x21, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, data.length, true)
    local.setUint16(26, name.length, true)
    new Uint8Array(local.buffer).set(name, 30)
    localParts.push(local.buffer, data)

    const central = new DataView(new ArrayBuffer(46 + name.length))
    central.setUint32(0, 0x02014b50, true)
    central.setUint16(4, 20, true)
    central.setUint16(6, 20, true)
    central.setUint16(14, 0x21, true)
    central.setUint32(16, crc, true)
    central.setUint32(20, data.length, true)
    central.setUint32(24, data.length, true)
    central.setUint16(28, name.length, true)
    central.setUint32(42, offset, true)
    new Uint8Array(central.buffer).set(name, 46)
    directory.push(central.buffer)
    offset += local.byteLength + data.length
    directorySize += central.byteLength
    if (offset + directorySize + 22 >= 0xffffffff) throw new RangeError("ZIP32 size limit exceeded")
  }

  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, directorySize, true)
  end.setUint32(16, offset, true)
  return new Blob([...localParts, ...directory, end.buffer], { type: EXCEL_MIME })
}

export function downloadWorkbook(sheets: readonly WorkbookSheet[], filename: string) {
  const url = URL.createObjectURL(createWorkbook(sheets))
  const link = document.createElement("a")
  try {
    link.href = url
    link.download = filename
    link.hidden = true
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
}
