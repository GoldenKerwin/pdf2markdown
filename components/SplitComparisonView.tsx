/**
 * ============================================
 * Premium Split Comparison View
 * ============================================
 * Apple-inspired design with:
 * - Left: Markdown preview with source toggle
 * - Right: Original file viewer (PDF/Image/DOCX)
 * - Independent scrolling for both panels
 * - Smooth hover/click interactions
 * - Premium layout and animations
 * - Bidirectional highlighting with scroll sync
 */

'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Image, File, ChevronLeft, BookOpen, Code, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MarkdownPreview } from './MarkdownPreview'
import { PDFViewer } from './PDFViewer'
import { ImageViewer } from './ImageViewer'
import { DocxViewer } from './DocxViewer'
import type { BlockMetadata, ConversionResult } from '@/types'

interface SplitComparisonViewProps {
  result: ConversionResult
  onBack: () => void
}

type FileType = 'pdf' | 'image' | 'docx' | 'unknown'

export function SplitComparisonView({ result, onBack }: SplitComparisonViewProps) {
  const [hoveredBlockId, setHoveredBlockId] = useState<string | undefined>()
  const [selectedBlockId, setSelectedBlockId] = useState<string | undefined>()
  const [activePanel, setActivePanel] = useState<'left' | 'right' | 'both'>('both')

  // Refs for scrolling to highlighted elements
  const markdownPanelRef = useRef<HTMLDivElement>(null)
  const filePanelRef = useRef<HTMLDivElement>(null)

  // Track the last selected block to avoid redundant scroll operations
  const lastSelectedBlockRef = useRef<string | null>(null)

  // 检测文件类型
  const fileType: FileType = result.meta.type || 'unknown'

  // 处理块悬停
  const handleBlockHover = useCallback((blockId: string | undefined) => {
    setHoveredBlockId(blockId)
  }, [])

  // 处理块选择 - 改进的滚动逻辑
  const handleBlockSelect = useCallback((blockId: string) => {
    setSelectedBlockId(blockId)

    // 只在选中块变化时执行滚动
    if (blockId === lastSelectedBlockRef.current) {
      return
    }
    lastSelectedBlockRef.current = blockId

    // 使用 requestAnimationFrame 确保 DOM 更新后再滚动
    requestAnimationFrame(() => {
      // 尝试在两个面板中查找高亮元素并滚动
      const markdownPanel = markdownPanelRef.current
      const filePanel = filePanelRef.current

      if (markdownPanel) {
        const highlightedElement = markdownPanel.querySelector(
          `[data-block-id="${blockId}"]`
        ) as HTMLElement
        if (highlightedElement) {
          highlightedElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest'
          })
        }
      }

      if (filePanel) {
        const highlightedElement = filePanel.querySelector(
          `[data-block-id="${blockId}"]`
        ) as HTMLElement
        if (highlightedElement) {
          highlightedElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest'
          })
        }
      }
    })
  }, [])

  // 清除选择
  const handleClearSelection = useCallback(() => {
    setSelectedBlockId(undefined)
  }, [])

  // 键盘快捷键支持
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClearSelection()
      }
      if (e.key === 'ArrowLeft' && activePanel === 'both') {
        setActivePanel('left')
      }
      if (e.key === 'ArrowRight' && activePanel === 'both') {
        setActivePanel('right')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activePanel, handleClearSelection])

  return (
    <div className="h-full flex flex-col animate-fade-in">
      {/* Premium toolbar - 优化高度 */}
      <div className={cn(
        'flex items-center justify-between gap-4',
        'rounded-t-2xl border border-border/50 bg-card/60 backdrop-blur-xl px-4 py-3',
        'shadow-xl shadow-black/10',
        'flex-shrink-0'
      )}>
        <div className="flex items-center gap-4">
          {/* Back button */}
          <button
            onClick={onBack}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-lg',
              'bg-secondary/50 hover:bg-secondary/70',
              'border border-border/30',
              'transition-all duration-200 hover:scale-105',
              'font-medium text-sm'
            )}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>返回</span>
          </button>

          {/* File info */}
          <div className="h-6 w-px bg-border/50" />
          <div>
            <p className="text-sm font-semibold truncate max-w-md">{result.meta.filename}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="uppercase">{fileType}</span>
              {result.meta.pages && <span>· {result.meta.pages} 页</span>}
              {result.meta.duration && <span>· {Math.round(result.meta.duration / 1000)}s</span>}
            </div>
          </div>
        </div>

        {/* View toggle buttons */}
        <div className="flex items-center gap-2">
          {[
            { key: 'left', label: 'Markdown', icon: BookOpen },
            { key: 'right', label: '原文件', icon: FileText },
            { key: 'both', label: '对照', icon: Code },
          ].map((view) => (
            <button
              key={view.key}
              onClick={() => setActivePanel(view.key as any)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium',
                'transition-all duration-200',
                activePanel === view.key
                  ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-105'
                  : 'bg-secondary/50 hover:bg-secondary/70 border border-border/30'
              )}
            >
              <view.icon className="h-4 w-4" />
              <span>{view.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main content area - split panels - 左右等宽 */}
      <div className={cn(
        'flex-1 grid gap-0 overflow-hidden border-x border-b border-border rounded-b-2xl bg-card/40 backdrop-blur-xl',
        activePanel === 'both' ? 'grid-cols-2' : 'grid-cols-1',  // 左右等宽 50/50
        'max-w-full w-full'
      )}>
        {/* ==================== Left Panel: Markdown ==================== */}
        {(activePanel === 'left' || activePanel === 'both') && (
          <div className={cn(
            'flex flex-col h-full overflow-hidden',
            activePanel === 'both' && 'border-r border-border/50'
          )}>
            {/* Panel header - 优化高度 */}
            <div className={cn(
              'flex items-center justify-between gap-2 px-4 py-2',
              'bg-secondary/30 border-b border-border/50',
              'backdrop-blur-sm',
              'flex-shrink-0'
            )}>
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10">
                  <BookOpen className="h-4 w-4 text-primary" />
                </div>
                <span className="text-sm font-semibold">Markdown 结果</span>
              </div>
              {result.markdown && (
                <span className="text-xs text-muted-foreground font-mono">
                  {result.markdown.split('\n').length} 行
                </span>
              )}
            </div>

            {/* Markdown content with custom scrollbar */}
            <div ref={markdownPanelRef} className="flex-1 overflow-auto custom-scrollbar p-4">
              <MarkdownPreview
                markdown={result.markdown || ''}
                filename={result.meta.filename || ''}
                metadata={result.metadata}
                onBlockHover={handleBlockHover}
                onBlockClick={handleBlockSelect}
                highlightedBlockId={selectedBlockId}
                hoveredBlockId={hoveredBlockId}
                showDownloadButton={false}
                showHeader={false}
              />
            </div>
          </div>
        )}

        {/* ==================== Right Panel: Original File ==================== */}
        {(activePanel === 'right' || activePanel === 'both') && (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Panel header - 优化高度 */}
            <div className={cn(
              'flex items-center justify-between gap-2 px-4 py-2',
              'bg-secondary/30 border-b border-border/50',
              'backdrop-blur-sm',
              'flex-shrink-0'
            )}>
              <div className="flex items-center gap-2">
                <div className={cn(
                  'p-1.5 rounded-lg',
                  fileType === 'pdf' && 'bg-rose-500/10',
                  fileType === 'image' && 'bg-emerald-500/10',
                  fileType === 'docx' && 'bg-blue-500/10'
                )}>
                  {fileType === 'pdf' && <FileText className="h-4 w-4 text-rose-500" />}
                  {fileType === 'image' && <Image className="h-4 w-4 text-emerald-500" />}
                  {fileType === 'docx' && <File className="h-4 w-4 text-blue-500" />}
                </div>
                <span className="text-sm font-semibold">原文件预览</span>
              </div>
              <span className={cn(
                'text-xs text-muted-foreground uppercase font-semibold',
                fileType === 'pdf' && 'text-rose-500',
                fileType === 'image' && 'text-emerald-500',
                fileType === 'docx' && 'text-blue-500'
              )}>
                {fileType}
              </span>
            </div>

            {/* File content with custom scrollbar */}
            <div ref={filePanelRef} className="flex-1 overflow-auto custom-scrollbar bg-secondary/10">
              {fileType === 'pdf' ? (
                <PDFViewer
                  file={result.file}
                  metadata={result.metadata || []}
                  highlightedBlockId={selectedBlockId}
                  hoveredBlockId={hoveredBlockId}
                  onBlockHover={handleBlockHover}
                  onBlockSelect={handleBlockSelect}
                  startPage={result.startPage}
                  endPage={result.endPage}
                />
              ) : fileType === 'image' ? (
                <ImageViewer
                  file={result.file}
                  metadata={result.metadata || []}
                  highlightedBlockId={selectedBlockId}
                  hoveredBlockId={hoveredBlockId}
                  onBlockHover={handleBlockHover}
                  onBlockSelect={handleBlockSelect}
                />
              ) : fileType === 'docx' ? (
                <DocxViewer />
              ) : (
                <div className="flex h-full items-center justify-center p-12">
                  <div className="text-center">
                    <File className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
                    <p className="text-muted-foreground">不支持的文件类型</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
