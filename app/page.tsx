'use client'

/**
 * ============================================
 * Premium Home Page
 * ============================================
 * Apple-inspired design with:
 * - Elegant welcome hero with animated gradient
 * - Smooth layout transitions
 * - Premium card treatments
 * - Refined spacing and typography
 * - Sophisticated footer design
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Header } from '@/components/Header'
import { FileUpload } from '@/components/FileUpload'
import { MarkdownPreview } from '@/components/MarkdownPreview'
import { ConversionHistory } from '@/components/ConversionHistory'
import { PDFViewer } from '@/components/PDFViewer'
import { SplitComparisonView } from '@/components/SplitComparisonView'
import { ArrowLeft, Download, FileText, Sparkles } from 'lucide-react'
import { generateId, cn } from '@/lib/utils'
import type { ConversionResult, ConversionProgress, BlockMetadata } from '@/types'

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [currentResult, setCurrentResult] = useState<ConversionResult | null>(null)
  const [history, setHistory] = useState<ConversionResult[]>([])
  const [progress, setProgress] = useState<ConversionProgress>({
    status: 'idle',
    message: '',
  })
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined)
  const [startPage, setStartPage] = useState<number>(1)
  const [endPage, setEndPage] = useState<number>(1)
  const [viewMode, setViewMode] = useState<'upload' | 'result'>('upload')
  const [currentFileObj, setCurrentFileObj] = useState<File | null>(null) // 保存当前文件对象

  const progressRef = useRef(progress)
  progressRef.current = progress

  const handleFileSelect = useCallback(async (file: File) => {
    setSelectedFile(file)
    setCurrentFileObj(file) // 保存文件对象
    setProgress({
      status: 'idle',
      message: '',
    })

    // 如果是 PDF 文件，获取页数
    if (file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch('/api/pdf/page-count', {
          method: 'POST',
          body: formData,
        })

        const data = await response.json()

        if (data.success) {
          setTotalPages(data.pageCount)
          setStartPage(1)
          setEndPage(data.pageCount)
        } else {
          console.error('获取 PDF 页数失败:', data.error)
          setTotalPages(undefined) // 设置为undefined，表示无法获取页数
        }
      } catch (error) {
        console.error('获取 PDF 页数失败:', error)
        setTotalPages(undefined) // 设置为undefined，表示无法获取页数
      }
    } else {
      setTotalPages(undefined) // 非PDF文件，设置为undefined
    }
  }, [])

  const handleConvert = useCallback(async () => {
    if (!selectedFile) return

    const formData = new FormData()
    formData.append('file', selectedFile)

    // 如果是 PDF 且指定了页数范围，添加到 formData
    if (selectedFile.name.toLowerCase().endsWith('.pdf') && totalPages > 0) {
      formData.append('startPage', startPage.toString())
      formData.append('endPage', endPage.toString())
    }

    try {
      setProgress({
        status: 'processing',
        message: '正在上传文件...',
        currentPage: 0,
        totalPages: 0,
      })

      const response = await fetch('/api/convert/stream', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('转换请求失败')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('无法读取响应流')
      }

      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()

        if (done) break

        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\n\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.trim()) continue

          const eventMatch = line.match(/^event: (\w+)\ndata: (.+)$/s)
          if (eventMatch) {
            const [, eventType, dataStr] = eventMatch
            try {
              const data = JSON.parse(dataStr)

              switch (eventType) {
                case 'start':
                  setProgress({
                    status: 'processing',
                    message: '开始转换...',
                    currentPage: 0,
                    totalPages: 0,
                  })
                  break

                case 'pageInfo':
                  setProgress({
                    status: 'processing',
                    message: `准备转换第 ${data.startPage}-${data.endPage} 页...`,
                    currentPage: data.startPage,
                    totalPages: data.endPage,
                  })
                  break

                case 'progress':
                  setProgress({
                    status: 'processing',
                    message: data.message,
                    currentPage: data.currentPage,
                    totalPages: data.totalPages,
                  })
                  break

                case 'complete':
                  const result: ConversionResult = {
                    id: generateId(),
                    success: true,
                    markdown: data.markdown,
                    metadata: data.metadata,
                    file: currentFileObj || undefined, // 保存文件对象
                    startPage: startPage,  // 保存起始页
                    endPage: endPage,      // 保存结束页
                    meta: {
                      filename: data.meta.filename,
                      type: data.meta.type as any,
                      pages: data.meta.pages,
                      duration: data.meta.duration,
                      timestamp: Date.now(),
                    },
                  }

                  setCurrentResult(result)
                  setHistory((prev) => [result, ...prev.slice(0, 9)])
                  setViewMode('result')

                  setProgress({
                    status: 'completed',
                    message: '转换完成！',
                  })
                  break

                case 'error':
                  throw new Error(data.error || '转换失败')

                default:
                  console.log('未知事件类型:', eventType, data)
              }
            } catch (parseError) {
              console.error('解析 SSE 数据失败:', parseError, dataStr)
            }
          }
        }
      }
    } catch (error) {
      console.error('转换失败:', error)

      const errorResult: ConversionResult = {
        id: generateId(),
        success: false,
        error: error instanceof Error ? error.message : '转换失败',
        meta: {
          filename: selectedFile.name,
          type: 'unknown',
          timestamp: Date.now(),
        },
      }

      setCurrentResult(errorResult)
      setHistory((prev) => [errorResult, ...prev.slice(0, 9)])

      setProgress({
        status: 'error',
        message: error instanceof Error ? error.message : '转换失败',
      })
    }
  }, [selectedFile, totalPages, startPage, endPage])

  const handleBackToUpload = useCallback(() => {
    setViewMode('upload')
    setCurrentResult(null)
    setSelectedFile(null)
    setCurrentFileObj(null) // 清理文件对象
    setTotalPages(undefined)
    setStartPage(1)
    setEndPage(1)
    setProgress({
      status: 'idle',
      message: '',
    })
  }, [])

  const handleClear = useCallback(() => {
    handleBackToUpload()
  }, [handleBackToUpload])

  const handleHistorySelect = useCallback((result: ConversionResult) => {
    if (result.success) {
      setCurrentResult(result)
      setViewMode('result')
    }
  }, [])

  const handleHistoryDelete = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id))
    if (currentResult?.id === id) {
      if (history.length <= 1) {
        handleBackToUpload()
      } else {
        setCurrentResult(null)
      }
    }
  }, [currentResult, history.length, handleBackToUpload])

  const handlePageRangeChange = useCallback((newStartPage: number, newEndPage: number) => {
    setStartPage(newStartPage)
    setEndPage(newEndPage)
  }, [])

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated background gradient */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/3 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/2 rounded-full blur-3xl" />
      </div>

      <Header />

      <main className="container mx-auto px-6 py-12">
        {viewMode === 'upload' ? (
          // ==================== Upload View ====================
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-4 max-w-7xl mx-auto animate-fade-in">
            {/* Left side: Upload area */}
            <div className="lg:col-span-3 space-y-8">
              {/* Premium welcome card */}
              <div className={cn(
                'relative group',
                'rounded-3xl p-10 text-center',
                'border border-border/50 bg-card/40 backdrop-blur-xl',
                'shadow-2xl shadow-black/20',
                'overflow-hidden',
                'animate-slide-in-left'
              )}>
                {/* Animated gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                {/* Content */}
                <div className="relative">
                  {/* Icon with glow */}
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 shadow-lg shadow-primary/20">
                    <Sparkles className="h-10 w-10 text-primary" />
                  </div>

                  <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-foreground via-foreground to-foreground/70 bg-clip-text text-transparent">
                    文档转 Markdown
                  </h1>

                  <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto leading-relaxed">
                    智能识别 PDF、Word 和图片，生成结构化 Markdown
                  </p>

                  {/* Feature badges */}
                  <div className="flex items-center justify-center gap-6 flex-wrap">
                    {[
                      { icon: FileText, label: '支持 PDF/Word/图片' },
                      { icon: Download, label: '一键下载' },
                      { icon: Sparkles, label: '高精度识别' },
                    ].map((feature, index) => (
                      <div
                        key={feature.label}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary/30 border border-border/30 backdrop-blur-sm"
                        style={{
                          animationDelay: `${index * 100}ms`,
                        }}
                      >
                        <feature.icon className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">{feature.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Upload component */}
              <FileUpload
                onFileSelect={handleFileSelect}
                onConvert={handleConvert}
                progress={progress}
                disabled={progress.status === 'processing'}
                totalPages={totalPages}
                onPageRangeChange={handlePageRangeChange}
              />
            </div>

            {/* Right side: History */}
            <div className="lg:col-span-1 animate-slide-in-right" style={{ animationDelay: '150ms' }}>
              <div className="sticky top-24">
                <div className={cn(
                  'rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl p-6 shadow-xl',
                  'transition-all duration-300 hover:shadow-2xl'
                )}>
                  <ConversionHistory
                    history={history}
                    onSelect={handleHistorySelect}
                    onDelete={handleHistoryDelete}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          // ==================== Result View ====================
          <div className="w-full h-[calc(100vh-80px)] px-4 animate-scale-in">
            {currentResult && (
              <SplitComparisonView
                result={currentResult}
                onBack={handleBackToUpload}
              />
            )}
          </div>
        )}
      </main>

      {/* Premium footer */}
      <footer className={cn(
        'border-t border-border/50 bg-card/40 backdrop-blur-xl',
        'mt-20 transition-all duration-300'
      )}>
        <div className="container mx-auto px-6 py-12">
          {/* Usage hints - show at bottom of footer, only in result mode */}
          {viewMode === 'result' && currentResult && currentResult.success && (
            <div className={cn(
              'mb-8 rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5',
              'shadow-lg animate-fade-in'
            )}>
              <div className="flex items-start gap-3 text-sm">
                <div className="p-2 rounded-lg bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-2">
                  <p className="font-semibold text-foreground">使用提示</p>
                  <ul className="space-y-1.5 text-xs text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>悬停在任意内容上，两侧会同步高亮对应的块</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>点击任意内容，会锁定选中状态并滚动到对应位置</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>点击"清除"按钮或按 ESC 键取消选中</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>使用顶部按钮切换单栏或双栏视图</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {/* About */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">关于</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                基于 DeepSeek-OCR 的智能文档转换服务，提供高精度的文档识别和格式转换
              </p>
            </div>

            {/* Features */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">功能特性</h3>
              <ul className="text-sm text-muted-foreground space-y-2">
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-primary" />
                  <span>支持 PDF、Word、图片格式</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-primary" />
                  <span>高精度 OCR 识别</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-primary" />
                  <span>结构化 Markdown 输出</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-primary" />
                  <span>元数据保留（用于对照）</span>
                </li>
              </ul>
            </div>

            {/* Copyright */}
            <div className="flex flex-col items-start md:items-end space-y-3">
              <p className="text-sm text-muted-foreground">
                © 2025 PDF2Markdown
              </p>
              <p className="text-xs text-muted-foreground/60">
                Designed with precision
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
