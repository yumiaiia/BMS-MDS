"use client"

import { Download, FileSpreadsheet, X } from "lucide-react"
import { useId, useRef, useState } from "react"
import { downloadWorkbook, type WorkbookSheet } from "@/lib/workbook"
import styles from "../admin.module.css"

function formatCell(value: WorkbookSheet["rows"][number][number]) {
  if (value === null) return "—"
  if (typeof value === "object") return `${(value.percent * 100).toFixed(1)}%`
  return value
}

export function ExportTemplate({ title, description, filename, sheets }: {
  title: string
  description: string
  filename: string
  sheets: readonly WorkbookSheet[]
}) {
  const id = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [downloadStatus, setDownloadStatus] = useState<"idle" | "started" | "failed">("idle")

  function downloadTemplate() {
    try {
      downloadWorkbook(sheets, filename)
      setDownloadStatus("started")
    } catch {
      setDownloadStatus("failed")
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.secondaryButton}
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={(event) => {
          const dialog = dialogRef.current
          if (!dialog || dialog.open) return
          setDownloadStatus("idle")
          // Let the dialog restore focus here even in browsers that don't focus clicked buttons.
          event.currentTarget.focus()
          dialog.showModal()
        }}
      >
        <FileSpreadsheet size={16} aria-hidden="true" />模板示例
      </button>
      <dialog
        ref={dialogRef}
        id={id}
        className={`${styles.modal} ${styles.exportDialog}`}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-notice ${id}-description`}
      >
        <div className={styles.modalHeader}>
          <h2 id={`${id}-title`}>{title}</h2>
          <button type="button" aria-label="关闭" onClick={() => dialogRef.current?.close()}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={`${styles.modalBody} ${styles.exportBody}`}>
          <p id={`${id}-notice`} className={styles.exportNotice}>预览和下载均为固定虚构数据，不读取当前页面的数据。</p>
          <p id={`${id}-description`} className={styles.exportDescription}>{description}</p>
          {sheets.length === 0 ? <p className={styles.exportDescription}>没有可预览的工作表。</p> : null}
          {sheets.map(({ name, rows }, sheetIndex) => {
            const [header, ...body] = rows
            const sheetId = `${id}-sheet-${sheetIndex}`

            return (
              <section className={styles.exportSheet} key={sheetIndex}>
                <h3 id={sheetId}>{name}</h3>
                {header ? (
                  <div
                    className={styles.exportTableScroll}
                    role="region"
                    aria-label={`${name}（可横向滚动）`}
                    tabIndex={0}
                  >
                    <table className={`${styles.ledgerTable} ${styles.exportTable}`} aria-labelledby={sheetId}>
                      <thead>
                        <tr>{header.map((cell, index) => <th key={index} scope="col">{formatCell(cell)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {body.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => <td key={cellIndex}>{formatCell(cell)}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className={styles.exportDescription}>此工作表没有可预览的内容。</p>}
              </section>
            )
          })}
        </div>
        <div className={`${styles.modalFooter} ${styles.exportFooter}`}>
          <span className={styles.exportStatus} role="status" data-failed={downloadStatus === "failed"}>
            {downloadStatus === "started" ? "已发起 Excel 模板下载。" : downloadStatus === "failed" ? "未能发起 Excel 模板下载，请重试。" : null}
          </span>
          <button type="button" className={styles.primaryButton} disabled={sheets.length === 0} onClick={downloadTemplate}>
            <Download size={16} aria-hidden="true" />下载 Excel 模板
          </button>
        </div>
      </dialog>
    </>
  )
}
