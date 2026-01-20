/**
 * ============================================
 * Premium File Upload Component
 * ============================================
 * Apple-inspired design with:
 * - Elegant drag & drop with animated border
 * - Glass morphism effects
 * - Smooth micro-interactions
 * - Premium progress animations
 * - Refined typography and spacing
 */

'use client'

import { useCallback, useState, useEffect, useRef } from 'react'
import { Upload, File, X, ChevronDown, ChevronUp, FileText, Loader2 } from 'lucide-react'
import { Button } from './ui/button'
import { Progress } from './ui/progress'
import { cn, formatFileSize, validateFileType } from '@/lib/utils'
import type { FileInfo, ConversionProgress } from '@/types'

interface FileUploadProps {
  onFileSelect: (file: File) => void
  onConvert: () => void
  progress: ConversionProgress
  disabled?: boolean
  totalPages?: number
  onPageRangeChange?: (startPage: number, endPage: number) => void
}

export function FileUpload({
  onFileSelect,
  onConvert,
  progress,
  disabled = false,
  totalPages,
  onPageRangeChange,
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<FileInfo | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isDragReject, setIsDragReject] = useState(false)
  const [startPage, setStartPage] = useState<number>(1)
  const [endPage, setEndPage] = useState<number>(1)

  // 使用 ref 存储当前值，避免闭包问题
  const startPageRef = useRef(startPage)
  const endPageRef = useRef(endPage)
  const totalPagesRef = useRef(totalPages || 1)

  // 更新 ref 值
  useEffect(() => {
    startPageRef.current = startPage
  }, [startPage])

  useEffect(() => {
    endPageRef.current = endPage
  }, [endPage])

  useEffect(() => {
    totalPagesRef.current = totalPages || 1
  }, [totalPages])

  // 当总页数变化时，更新结束页
  useEffect(() => {
    if (totalPages && totalPages > 0) {
      setEndPage(totalPages)
    }
  }, [totalPages])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (disabled) {
      setIsDragReject(true)
      setIsDragging(false)
      return
    }

    setIsDragReject(false)
    setIsDragging(true)
  }, [disabled])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    setIsDragReject(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      setIsDragReject(false)

      if (disabled) return

      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) {
        handleFile(files[0])
      }
    },
    [disabled]
  )

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (files && files.length > 0) {
        handleFile(files[0])
      }
      // 重置 input，允许重复上传同一文件
      e.target.value = ''
    },
    []
  )

  const handleFile = (file: File) => {
    // 验证文件类型
    const validation = validateFileType(file, ['pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp'])

    if (!validation.valid) {
      alert(validation.error)
      return
    }

    // 确定文件类型
    const ext = file.name.toLowerCase().split('.').pop()
    let type: 'pdf' | 'docx' | 'image' = 'unknown'

    if (ext === 'pdf') type = 'pdf'
    else if (ext === 'docx') type = 'docx'
    else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '')) type = 'image'

    const fileInfo: FileInfo = {
      name: file.name,
      size: file.size,
      type,
      file,
    }

    setSelectedFile(fileInfo)

    // 重置页数范围
    setStartPage(1)
    if (totalPages) {
      setEndPage(totalPages)
    }

    onFileSelect(file)
  }

  const handleClear = useCallback(() => {
    setSelectedFile(null)
    setStartPage(1)
    setEndPage(totalPages || 1)
  }, [totalPages])

  // 处理起始页输入变化 - 允许自由编辑，移除max限制
  const handleStartPageInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10)

    // 允许任何大于0的值，不做max限制
    if (!isNaN(value) && value >= 1) {
      const currentEndPage = endPageRef.current
      setStartPage(value)

      if (value > currentEndPage) {
        setEndPage(value)
      }

      if (onPageRangeChange) {
        onPageRangeChange(value, Math.max(value, currentEndPage))
      }
    }
  }, [onPageRangeChange])

  // 处理结束页输入变化 - 允许自由编辑，移除max限制
  const handleEndPageInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10)

    // 允许任何大于0的值，不做max限制
    if (!isNaN(value) && value >= 1) {
      const currentStartPage = startPageRef.current
      setEndPage(value)

      if (value < currentStartPage) {
        setStartPage(value)
      }

      if (onPageRangeChange) {
        onPageRangeChange(Math.min(currentStartPage, value), value)
      }
    }
  }, [onPageRangeChange])

  // 处理起始页上下键 - 移除max限制
  const handleStartPageKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    let newStartPage = startPageRef.current

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      newStartPage = newStartPage + 1
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      newStartPage = Math.max(1, newStartPage - 1)
    } else {
      return
    }

    const currentEndPage = endPageRef.current
    setStartPage(newStartPage)

    if (newStartPage > currentEndPage) {
      setEndPage(newStartPage)
    }

    if (onPageRangeChange) {
      onPageRangeChange(newStartPage, Math.max(newStartPage, currentEndPage))
    }
  }, [onPageRangeChange])

  // 处理结束页上下键 - 移除max限制
  const handleEndPageKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    let newEndPage = endPageRef.current

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      newEndPage = newEndPage + 1
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      newEndPage = Math.max(1, newEndPage - 1)
    } else {
      return
    }

    const currentStartPage = startPageRef.current
    setEndPage(newEndPage)

    if (newEndPage < currentStartPage) {
      setStartPage(newEndPage)
    }

    if (onPageRangeChange) {
      onPageRangeChange(Math.min(currentStartPage, newEndPage), newEndPage)
    }
  }, [onPageRangeChange])

  // 按钮增加/减少页数 - 移除max限制（虽然按钮已移除，但保留函数以防其他调用）
  const adjustStartPage = useCallback((delta: number) => {
    const currentStartPage = startPageRef.current
    const currentEndPage = endPageRef.current
    const newStartPage = Math.max(1, currentStartPage + delta)

    setStartPage(newStartPage)

    if (newStartPage > currentEndPage) {
      setEndPage(newStartPage)
    }

    if (onPageRangeChange) {
      onPageRangeChange(newStartPage, Math.max(newStartPage, currentEndPage))
    }
  }, [onPageRangeChange])

  const adjustEndPage = useCallback((delta: number) => {
    const currentStartPage = startPageRef.current
    const currentEndPage = endPageRef.current
    const newEndPage = Math.max(1, currentEndPage + delta)

    setEndPage(newEndPage)

    if (newEndPage < currentStartPage) {
      setStartPage(newEndPage)
    }

    if (onPageRangeChange) {
      onPageRangeChange(Math.min(currentStartPage, newEndPage), newEndPage)
    }
  }, [onPageRangeChange])

  const isProcessing = progress.status === 'processing'
  const isPdf = selectedFile?.type === 'pdf'
  // 只有PDF且页数大于1时才显示页数范围选择器
  const showPageRange = isPdf && totalPages && totalPages > 1 && !isProcessing

  return (
    <div className="space-y-6">
      {!selectedFile ? (
        // ==================== Premium Drag & Drop Zone ====================
        <div
          className={cn(
            'relative group cursor-pointer',
            'animate-fade-in'
          )}
        >
          {/* 绿色边缘光效层 - 使用 emerald 绿色 */}
          <div className={cn(
            'absolute -inset-[2px] -z-10 rounded-3xl transition-all duration-500',
            'bg-emerald-500 opacity-0 blur-xl',
            isDragging && 'opacity-80 animate-pulse',
            'group-hover:opacity-50'
          )} />

          {/* Main container */}
          <div
            className={cn(
              'relative rounded-3xl border-2 border-border/40 bg-card/30 backdrop-blur-xl p-16 text-center',
              'transition-all duration-300 ease-out',
              isDragging && !isDragReject
                ? 'border-emerald-400 scale-[1.01] bg-card/40 shadow-2xl shadow-emerald-500/30'
                : 'hover:border-emerald-400 hover:bg-card/40 hover:shadow-2xl hover:shadow-emerald-500/20',
              isDragReject
                ? 'border-destructive/50 bg-destructive/5'
                : '',
              disabled && 'opacity-50 cursor-not-allowed hover:scale-100 hover:shadow-lg'
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="file-upload"
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={handleFileChange}
              accept=".pdf,.docx,.png,.jpg,.jpeg,.webp"
              disabled={disabled}
            />

            {/* Icon with animated glow */}
            <div className="relative inline-flex items-center justify-center mb-8">
              {/* Glow effect */}
              <div className={cn(
                'absolute inset-0 bg-emerald-500/20 rounded-3xl blur-2xl transition-all duration-500',
                isDragging ? 'scale-150 opacity-75' : 'scale-100 opacity-0 group-hover:opacity-75'
              )} />

              {/* Icon container - 可点击触发上传 */}
              <button
                type="button"
                onClick={() => document.getElementById('file-upload')?.click()}
                className={cn(
                  'relative flex items-center justify-center w-24 h-24 rounded-2xl',
                  'bg-gradient-to-br from-emerald-500/10 to-emerald-500/5',
                  'border border-emerald-500/30',
                  'transition-all duration-300 ease-out',
                  'cursor-pointer hover:scale-110 hover:border-emerald-400 active:scale-95',
                  isDragging ? 'scale-110 rotate-3 border-emerald-400' : ''
                )}
              >
                <Upload className={cn(
                  'h-12 w-12 text-emerald-400 transition-all duration-300',
                  isDragging && 'animate-bounce'
                )} />
              </button>
            </div>

            {/* Animated title */}
            <h3 className="text-3xl font-bold mb-4 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent transition-all duration-300">
              {isDragging ? '释放文件开始转换' : '拖拽文件或点击选择'}
            </h3>

            {/* Description */}
            <p className="text-base text-muted-foreground mb-10 max-w-md mx-auto leading-relaxed">
              支持 PDF、Word (.docx) 和图片格式，最大 30MB
            </p>

            {/* File type badges */}
            <div className="flex items-center justify-center gap-4 mb-8">
              {[
                { type: 'PDF', color: 'text-rose-400', bg: 'bg-rose-400/10 border-rose-400/20' },
                { type: 'Word', color: 'text-blue-400', bg: 'bg-blue-400/10 border-blue-400/20' },
                { type: '图片', color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
              ].map((badge) => (
                <div
                  key={badge.type}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-xl',
                    'border backdrop-blur-sm',
                    'transition-all duration-300 hover:scale-105',
                    badge.bg
                  )}
                >
                  <FileText className={cn('h-4 w-4', badge.color)} />
                  <span className="text-sm font-medium">{badge.type}</span>
                </div>
              ))}
            </div>

            {/* Subtle hint */}
            <p className="text-xs text-muted-foreground/60 tracking-wide">
              拖拽文件至此或点击浏览
            </p>
          </div>
        </div>
      ) : (
        // ==================== File Preview & Actions ====================
        <div className="space-y-6 animate-scale-in">
          {/* Premium file preview card */}
          <div className={cn(
            'relative group',
            'rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl p-8',
            'shadow-xl shadow-black/20',
            'transition-all duration-300 hover:shadow-2xl'
          )}>
            {/* Decorative gradient */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

            <div className="relative flex items-start gap-6">
              {/* File icon with glow */}
              <div className={cn(
                'relative flex-shrink-0',
                'flex items-center justify-center w-20 h-20 rounded-2xl',
                'bg-gradient-to-br from-secondary to-secondary/50',
                'border border-border/50',
                'transition-all duration-300',
                !isProcessing && 'group-hover:scale-110 group-hover:shadow-lg',
                isProcessing && 'opacity-50'
              )}>
                <FileText className="h-10 w-10 text-foreground" />
              </div>

              {/* File info */}
              <div className="flex-1 min-w-0 space-y-3">
                <div className="space-y-1">
                  <p className="text-xl font-semibold truncate">
                    {selectedFile.name}
                  </p>
                  <div className="flex items-center gap-3 text-sm flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-secondary/50 border border-border/30 font-semibold uppercase tracking-wide text-xs">
                      {selectedFile.type}
                    </span>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <span className="text-muted-foreground">{formatFileSize(selectedFile.size)}</span>
                    {isPdf && totalPages && totalPages > 0 && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-border" />
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <FileText className="h-3.5 w-3.5" />
                          {totalPages} 页
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Clear button */}
              {!isProcessing && (
                <button
                  onClick={handleClear}
                  className="flex-shrink-0 p-3 rounded-xl hover:bg-destructive/10 transition-all duration-200 group/btn"
                  title="移除文件"
                >
                  <X className="h-5 w-5 text-muted-foreground group-hover/btn:text-destructive transition-colors" />
                </button>
              )}
            </div>
          </div>

          {/* Premium page range selector */}
          {showPageRange && (
            <div className={cn(
              'rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl p-8',
              'shadow-xl shadow-black/10',
              'animate-fade-in'
            )}>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-xl bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <h4 className="text-lg font-semibold">选择转换范围</h4>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] gap-6 mb-6">
                {/* Start page input */}
                <div className="space-y-3">
                  <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider text-xs">
                    起始页
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={startPage}
                    onChange={handleStartPageInputChange}
                    className={cn(
                      'w-full px-5 py-4 rounded-xl',
                      'bg-background/50 border-2 border-border/30',
                      'text-center text-xl font-semibold font-mono',
                      'transition-all duration-200',
                      'focus:border-primary/50 focus:bg-background/80 focus:shadow-lg focus:shadow-primary/10',
                      'hover:border-border/50'
                    )}
                    disabled={isProcessing}
                    placeholder="1"
                  />
                </div>

                {/* Arrow separator */}
                <div className="flex items-center justify-center pt-8">
                  <div className="w-12 h-0.5 bg-gradient-to-r from-transparent via-border to-transparent" />
                </div>

                {/* End page input */}
                <div className="space-y-3">
                  <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider text-xs">
                    结束页
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={endPage}
                    onChange={handleEndPageInputChange}
                    className={cn(
                      'w-full px-5 py-4 rounded-xl',
                      'bg-background/50 border-2 border-border/30',
                      'text-center text-xl font-semibold font-mono',
                      'transition-all duration-200',
                      'focus:border-primary/50 focus:bg-background/80 focus:shadow-lg focus:shadow-primary/10',
                      'hover:border-border/50'
                    )}
                    disabled={isProcessing}
                    placeholder="1"
                  />
                </div>
              </div>

              {/* Info banner */}
              <div className={cn(
                'flex items-center justify-center gap-3 px-6 py-4 rounded-2xl',
                'bg-primary/5 border border-primary/10',
                'backdrop-blur-sm'
              )}>
                <FileText className="h-4 w-4 text-primary/60" />
                <p className="text-sm font-medium">
                  将转换第 <span className="font-bold text-primary">{startPage}</span> 页到第 <span className="font-bold text-primary">{endPage}</span> 页
                  <span className="mx-2 text-border">·</span>
                  共 <span className="font-bold text-foreground">{endPage - startPage + 1}</span> 页
                </p>
              </div>
            </div>
          )}

          {/* Premium progress display */}
          {isProcessing && (
            <div className={cn(
              'rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl p-8',
              'shadow-xl shadow-black/10',
              'animate-fade-in'
            )}>
              <div className="flex items-center gap-4 mb-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse" />
                  <Loader2 className="relative h-6 w-6 animate-spin text-primary" />
                </div>
                <h4 className="text-lg font-semibold">正在转换文档...</h4>
              </div>

              <div className="space-y-4">
                <Progress
                  value={progress.totalPages ? (progress.currentPage || 0) / progress.totalPages * 100 : 0}
                  className="h-3"
                />
                <div className="flex items-center justify-between text-sm">
                  <p className="text-muted-foreground flex-1">
                    {progress.message}
                  </p>
                  {progress.totalPages && progress.currentPage && (
                    <span className="ml-4 font-mono text-xs px-3 py-1 rounded-lg bg-secondary/50 border border-border/30">
                      {progress.currentPage} / {progress.totalPages}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Premium convert button */}
          {!isProcessing && (
            <Button
              onClick={onConvert}
              className={cn(
                'w-full py-7 text-base font-semibold',
                'rounded-2xl shadow-xl shadow-primary/20',
                'hover:shadow-2xl hover:shadow-primary/30 hover:-translate-y-1',
                'active:translate-y-0 active:shadow-lg',
                'transition-all duration-300 ease-out'
              )}
              size="lg"
            >
              <span className="flex items-center gap-3">
                <Upload className="h-5 w-5" />
                开始转换
              </span>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
