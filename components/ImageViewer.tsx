/**
 * ============================================
 * Premium Image Viewer Component
 * ============================================
 * Displays original image files with overlay highlights
 */

'use client'

import { useState, useEffect, useCallback } from 'react'
import { Image, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { BlockMetadata } from '@/types'

interface ImageViewerProps {
  file?: File
  metadata?: BlockMetadata[]
  highlightedBlockId?: string
  hoveredBlockId?: string
  onBlockHover?: (blockId: string | undefined) => void
  onBlockSelect?: (blockId: string) => void
}

export function ImageViewer({
  file,
  metadata = [],
  highlightedBlockId,
  hoveredBlockId,
  onBlockHover,
  onBlockSelect,
}: ImageViewerProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)

  // Load image from File object
  useEffect(() => {
    if (!file) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    const url = URL.createObjectURL(file)
    setImageUrl(url)

    // Get image dimensions
    const img = new window.Image()
    img.onload = () => {
      setImageSize({ width: img.width, height: img.height })
      setIsLoading(false)
    }
    img.onerror = () => {
      setIsLoading(false)
    }
    img.src = url

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])

  // Calculate highlight style based on image dimensions
  const calculateHighlightStyle = (block: BlockMetadata) => {
    if (!imageSize) return null

    const [x1, y1, x2, y2] = block.bbox
    const left = (x1 / imageSize.width) * 100
    const top = (y1 / imageSize.height) * 100
    const width = ((x2 - x1) / imageSize.width) * 100
    const height = ((y2 - y1) / imageSize.height) * 100

    return { left, top, width, height }
  }

  const handleBlockClick = useCallback((block: BlockMetadata) => {
    onBlockSelect?.(block.block_id)
  }, [onBlockSelect])

  const handleBlockMouseEnter = useCallback((block: BlockMetadata) => {
    onBlockHover?.(block.block_id)
  }, [onBlockHover])

  const handleBlockMouseLeave = useCallback(() => {
    onBlockHover?.(undefined)
  }, [onBlockHover])

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-12">
        <div className="text-center">
          <Loader2 className="h-12 w-12 mx-auto mb-4 animate-spin text-primary" />
          <p className="text-muted-foreground">加载图片中...</p>
        </div>
      </div>
    )
  }

  if (!imageUrl) {
    return (
      <div className="flex h-full items-center justify-center p-12">
        <div className="text-center">
          <Image className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
          <p className="text-muted-foreground">无法加载图片</p>
          <p className="text-xs text-muted-foreground/60 mt-2">
            {file ? file.name : '无文件'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-full p-6">
      {/* Image container */}
      <div className="relative max-w-full inline-block">
        {/* Original image - 增大显示尺寸 */}
        <img
          src={imageUrl}
          alt={file?.name || 'Uploaded image'}
          className="max-w-full h-auto rounded-lg shadow-2xl"
          style={{ maxHeight: 'calc(100vh - 250px)', maxWidth: '1200px' }}
        />

        {/* Highlight overlays */}
        {imageSize && metadata.map((block) => {
          const style = calculateHighlightStyle(block)
          if (!style) return null

          const isHighlighted = highlightedBlockId === block.block_id
          const isHovered = hoveredBlockId === block.block_id

          return (
            <div
              key={block.block_id}
              data-block-id={block.block_id}
              className={cn(
                'absolute cursor-pointer border-2 transition-all duration-300',
                isHighlighted
                  ? 'bg-primary/50 border-primary shadow-xl shadow-primary/30 z-20'
                  : isHovered
                  ? 'bg-primary/35 border-primary/80 shadow-lg shadow-primary/20 z-20'
                  : 'bg-primary/15 border-primary/60 hover:bg-primary/25 hover:border-primary/70 z-10'
              )}
              style={{
                left: `${style.left}%`,
                top: `${style.top}%`,
                width: `${style.width}%`,
                height: `${style.height}%`,
                transform: isHighlighted ? 'scale(1.05)' : isHovered ? 'scale(1.02)' : 'scale(1)',
              }}
              onClick={() => handleBlockClick(block)}
              onMouseEnter={() => handleBlockMouseEnter(block)}
              onMouseLeave={handleBlockMouseLeave}
              title={`${block.label}: ${block.text}`}
            >
              {/* Label tooltip - 更明显的样式 */}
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

              {/* 高亮时的脉冲动画 */}
              {isHighlighted && (
                <div className="absolute inset-0 bg-primary/30 animate-ping rounded-sm" />
              )}
            </div>
          )
        })}
      </div>

      {/* Image info */}
      {imageSize && (
        <div className="mt-4 text-xs text-muted-foreground font-mono">
          {imageSize.width} × {imageSize.height} px
          {metadata.length > 0 && ` · ${metadata.length} 个标注块`}
        </div>
      )}
    </div>
  )
}
