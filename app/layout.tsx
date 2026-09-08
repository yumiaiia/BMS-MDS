import "./globals.css"

export const metadata = {
  title: "CBC-MDS 辅助筛查",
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
