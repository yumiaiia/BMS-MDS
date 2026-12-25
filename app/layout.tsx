import "./globals.css"

export const metadata = {
  title: "MDS 风险辅助识别",
  description: "面向医疗专业人士的血常规指标与指南条件辅助对照服务",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
