/**
 * ============================================
 * Premium PDF Viewer Component
 * ============================================
 * Displays original PDF files with:
 * - Extracted PDF pages only (not full document)
 * - Overlay highlights for converted blocks
 * - Zoom controls
 * - Auto-scroll to highlighted blocks
 */

'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { FileText, Loader2, ZoomIn, ZoomOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { BlockMetadata } from '@/types'

interface PDFViewerProps {
  file?: File
  metadata?: BlockMetadata[]
  highlightedBlockId?: string
  hoveredBlockId?: string
  onBlockHover?: (blockId: string | undefined) => void
  onBlockSelect?: (blockId: string) => void
  startPage?: number  // 起始页
  endPage?: number    // 结束页
  className?: string
}

export function PDFViewer({
  file,
  metadata = [],
  highlightedBlockId,
  hoveredBlockId,
  onBlockHover,
  onBlockSelect,
  startPage = 1,
  endPage,
  className = '',
}: PDFViewerProps) {
  const [extractedPdfUrl, setExtractedPdfUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(100)

  // Ref for the scroll container to enable auto-scroll
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  // Ref to track the last highlighted block for scroll animation
  const lastHighlightedRef = useRef<string | null>(null)

  // Extract PDF pages on mount
  useEffect(() => {
    let mounted = true

    const extractPdfPages = async () => {
      if (!file) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        // 准备表单数据
        const formData = new FormData()
        formData.append('file', file)
        formData.append('startPage', startPage.toString())
        if (endPage) {
          formData.append('endPage', endPage.toString())
        }

        // 调用提取 API
        const response = await fetch('/api/pdf/extract-pages', {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          throw new Error('提取页面失败')
        }

        // 检查响应是否为 PDF
        const contentType = response.headers.get('content-type')
        if (!contentType?.includes('application/pdf')) {
          const errorData = await response.json()
          throw new Error(errorData.error || '提取页面失败')
        }

        // 获取 PDF blob
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)

        if (mounted) {
          setExtractedPdfUrl(url)
          setIsLoading(false)
        }
      } catch (err) {
        if (mounted) {
          console.error('[PDFViewer] 提取失败:', err)
          setError(err instanceof Error ? err.message : '提取页面失败')
          setIsLoading(false)
        }
      }
    }

    extractPdfPages()

    return () => {
      mounted = false
      if (extractedPdfUrl) {
        URL.revokeObjectURL(extractedPdfUrl)
      }
    }
  }, [file, startPage, endPage])

  // Auto-scroll to highlighted block
  useEffect(() => {
    if (highlightedBlockId && highlightedBlockId !== lastHighlightedRef.current) {
      lastHighlightedRef.current = highlightedBlockId

      // Wait for the DOM to update, then scroll
      setTimeout(() => {
        const container = scrollContainerRef.current
        if (container) {
          const highlightedElement = container.querySelector(
            `[data-block-id="${highlightedBlockId}"]`
          ) as HTMLElement
          if (highlightedElement) {
            highlightedElement.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
              inline: 'center'
            })
          }
        }
      }, 300) // Increased delay to ensure iframe is loaded
    }
  }, [highlightedBlockId])

  // Handle zoom
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(200, prev + 25))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(50, prev - 25))
  }, [])

  const handleResetZoom = useCallback(() => {
    setZoom(100)
  }, [])

  // Handle block interactions
  const handleBlockClick = useCallback((block: BlockMetadata) => {
    onBlockSelect?.(block.block_id)
  }, [onBlockSelect])

  const handleBlockMouseEnter = useCallback((block: BlockMetadata) => {
    onBlockHover?.(block.block_id)
  }, [onBlockHover])

  const handleBlockMouseLeave = useCallback(() => {
    onBlockHover?.(undefined)
  }, [onBlockHover])

  // 计算提取后的页数和对应的原始页码
  const extractedPageCount = endPage
    ? endPage - startPage + 1
    : 1
  const pageMapping = Array.from({ length: extractedPageCount }, (_, i) => startPage + i)

  // 获取当前显示页面的块元数据
  const getBlocksForDisplayPage = useCallback((extractedPageIndex: number) => {
    // 提取后的PDF页码（从1开始）转换为原始页码
    const originalPageNumber = startPage + extractedPageIndex - 1
    return metadata.filter(block => {
      const isSamePage = block.page === originalPageNumber
      const hasValidBbox = block.bbox &&
        Array.isArray(block.bbox) &&
        block.bbox.length === 4 &&
        block.bbox.every(v => typeof v === 'number' && !isNaN(v)) &&
        !(block.bbox[0] === 0 && block.bbox[1] === 0 && block.bbox[2] === 0 && block.bbox[3] === 0)

      return isSamePage && hasValidBbox
    })
  }, [metadata, startPage])

  if (isLoading) {
    return (
      <div className={cn('flex flex-col h-full items-center justify-center p-12', className)}>
        <div className="text-center">
          <Loader2 className="h-12 w-12 mx-auto mb-4 animate-spin text-primary" />
          <p className="text-muted-foreground">准备 PDF 页面...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={cn('flex flex-col h-full items-center justify-center p-12', className)}>
        <div className="text-center">
          <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
          <p className="text-muted-foreground mb-2">{error}</p>
          <p className="text-xs text-muted-foreground/60">请确保文件是有效的 PDF</p>
        </div>
      </div>
    )
  }

  if (!extractedPdfUrl) {
    return (
      <div className={cn('flex flex-col h-full items-center justify-center p-12', className)}>
        <div className="text-center">
          <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
          <p className="text-muted-foreground">无法加载 PDF</p>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Toolbar */}
      <div className={cn(
        'flex items-center justify-between gap-3 px-5 py-3',
        'bg-secondary/30 border-b border-border/50',
        'backdrop-blur-sm flex-shrink-0'
      )}>
        {/* Page range info */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            转换页码: {startPage}
            {endPage && ` - ${endPage}`}
            <span className="text-muted-foreground ml-1">
              ({extractedPageCount} {extractedPageCount > 1 ? '页' : '页'})
            </span>
          </span>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleZoomOut}
            disabled={zoom <= 50}
            className={cn(
              'p-2 rounded-lg transition-all',
              'bg-secondary/50 hover:bg-secondary/70',
              'disabled:opacity-30 disabled:cursor-not-allowed',
              'hover:scale-105'
            )}
            title="缩小"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="px-3 py-2 rounded-lg text-sm font-medium bg-secondary/50 hover:bg-secondary/70 transition-all hover:scale-105"
            title="重置缩放"
          >
            {zoom}%
          </button>
          <button
            onClick={handleZoomIn}
            disabled={zoom >= 200}
            className={cn(
              'p-2 rounded-lg transition-all',
              'bg-secondary/50 hover:bg-secondary/70',
              'disabled:opacity-30 disabled:cursor-not-allowed',
              'hover:scale-105'
            )}
            title="放大"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* PDF display area with overlay highlights */}
      <div ref={scrollContainerRef} className="flex-1 overflow-auto custom-scrollbar bg-secondary/10 p-4">
        {pageMapping.map((originalPageNumber, extractedIndex) => {
          const extractedPageNumber = extractedIndex + 1 // 提取后的PDF页码（从1开始）
          const pageBlocks = getBlocksForDisplayPage(extractedPageNumber)
          const pagePdfUrl = `${extractedPdfUrl}#page=${extractedPageNumber}`

          return (
            <div key={extractedPageNumber} className="flex flex-col items-center mb-6">
              {/* Page header */}
              <div className="mb-2 px-4 py-1.5 rounded-full bg-secondary/50 border border-border/30">
                <span className="text-sm font-medium">
                  第 {originalPageNumber} 页
                  {pageBlocks.length > 0 && ` · ${pageBlocks.length} 个标注`}
                </span>
              </div>

              {/* Page container with iframe and overlay */}
              <div className="relative" style={{ maxWidth: '1600px', width: '100%' }}>
                {/* PDF iframe for this page */}
                <iframe
                  src={pagePdfUrl}
                  className="rounded-lg shadow-2xl border border-border/30 relative z-0"
                  style={{
                    width: '100%',
                    height: '850px',
                  }}
                  title={`PDF Page ${originalPageNumber} (extracted)`}
                />

                {/* Highlight overlays for this page */}
                {pageBlocks.length > 0 && (
                  <div className="absolute inset-0 pointer-events-none">
                    {pageBlocks.map((block) => {
                      const [x1, y1, x2, y2] = block.bbox

                      // PDF尺寸假设（A4标准 595x842 pt）
                      const pdfWidth = 595
                      const pdfHeight = 842

                      const left = (x1 / pdfWidth) * 100
                      const top = (y1 / pdfHeight) * 100
                      const width = ((x2 - x1) / pdfWidth) * 100
                      const height = ((y2 - y1) / pdfHeight) * 100

                      const isHighlighted = highlightedBlockId === block.block_id
                      const isHovered = hoveredBlockId === block.block_id

                      return (
                        <div
                          key={block.block_id}
                          data-block-id={block.block_id}
                          className={cn(
                            'absolute pointer-events-auto cursor-pointer border-2 transition-all duration-300',
                            isHighlighted
                              ? 'bg-primary/50 border-primary shadow-xl shadow-primary/30 z-20'
                              : isHovered
                              ? 'bg-primary/35 border-primary/80 shadow-lg shadow-primary/20 z-20'
                              : 'bg-primary/15 border-primary/60 hover:bg-primary/25 hover:border-primary/70 z-10'
                          )}
                          style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                            transform: isHighlighted ? 'scale(1.05)' : isHovered ? 'scale(1.02)' : 'scale(1)',
                          }}
                          onClick={() => handleBlockClick(block)}
                          onMouseEnter={() => handleBlockMouseEnter(block)}
                          onMouseLeave={handleBlockMouseLeave}
                          title={`${block.label}: ${block.text}`}
                        >
                          {/* Label tooltip */}
                          <div className={cn(
                            'absolute -top-7 left-0 px-2 py-1 rounded text-xs font-bold whitespace-nowrap transition-all duration-200',
                            isHighlighted
                              ? 'bg-primary text-primary-foreground shadow-lg'
                              : isHovered
                              ? 'bg-primary/90 text-primary-foreground shadow-md'
                              : 'bg-secondary/90 text-muted-foreground shadow-sm'
                          )}>
                            {block.label}
                          </div>

                          {/* 脉冲动画 */}
                          {isHighlighted && (
                            <div className="absolute inset-0 bg-primary/30 animate-ping rounded-sm" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
