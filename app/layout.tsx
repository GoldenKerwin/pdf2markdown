import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: '文档转 Markdown - PDF/Word/图片 转 Markdown 工具',
  description: '支持 PDF、Word (.docx)、图片转换为 Markdown 格式，使用 DeepSeek-OCR 高精度识别',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN" className="dark">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
