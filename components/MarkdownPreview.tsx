/**
 * Markdown 预览组件
 * 支持渲染预览和源码编辑
 *
 * 高级模式功能：
 * - 纯净 Markdown 显示和下载
 * - 元数据 JSON 下载
 * - 块级别悬停和点击交互
 * - 与原文件双向联动
 * - 自动滚动到高亮块
 */

'use client'

import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { Copy, Download, Trash2, FileJson, Code, Eye } from 'lucide-react'
import { Button } from './ui/button'
import { Textarea } from './ui/textarea'
import { copyToClipboard, downloadTextFile, getBaseFilename } from '@/lib/utils'
import type { BlockMetadata } from '@/types'

/**
 * 清理 Markdown 中的特殊标记
 */
function cleanMarkdownDisplay(markdown: string): string {
  if (!markdown) return ''
  let cleaned = markdown
  cleaned = cleaned.replace(/<\|ref\|>[^<]*<\/ref\|>/gi, '')
  cleaned = cleaned.replace(/<\|det\|>[\s\S]*?<\/det\|>/gi, '')
  cleaned = cleaned.replace(/<\|det\|>/gi, '')
  cleaned = cleaned.replace(/<\|grounding\|>/gi, '')
  cleaned = cleaned.replace(/<\|[^|]+\|>/gi, '')
  return cleaned.trim()
}

interface MarkdownPreviewProps {
  markdown: string
  filename: string
  metadata?: BlockMetadata[]
  onClear?: () => void
  onBlockClick?: (blockId: string) => void
  onBlockHover?: (blockId: string | undefined) => void
  highlightedBlockId?: string
  hoveredBlockId?: string
  showDownloadButton?: boolean
  showHeader?: boolean
}

export function MarkdownPreview({
  markdown,
  filename,
  metadata,
  onClear,
  onBlockClick,
  onBlockHover,
  highlightedBlockId,
  hoveredBlockId,
  showDownloadButton = true,
  showHeader = true,
}: MarkdownPreviewProps) {
  const [showSource, setShowSource] = useState(false)
  const [sourceCode, setSourceCode] = useState(markdown)
  const [copied, setCopied] = useState(false)

  // Ref for the content container to enable auto-scroll
  const contentContainerRef = useRef<HTMLDivElement>(null)
  // Ref to track the last highlighted block for scroll animation
  const lastHighlightedRef = useRef<string | null>(null)

  useEffect(() => {
    setSourceCode(markdown)
  }, [markdown])

  // Auto-scroll to highlighted block when it changes
  useEffect(() => {
    if (highlightedBlockId && highlightedBlockId !== lastHighlightedRef.current) {
      lastHighlightedRef.current = highlightedBlockId

      // Wait for the DOM to update, then scroll
      requestAnimationFrame(() => {
        const container = contentContainerRef.current
        if (container) {
          const highlightedElement = container.querySelector(
            `[data-block-id="${highlightedBlockId}"]`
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
    }
  }, [highlightedBlockId])

  const handleCopy = useCallback(async () => {
    const textToCopy = showSource ? sourceCode : markdown
    const success = await copyToClipboard(textToCopy)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [showSource, sourceCode, markdown])

  const handleDownloadMarkdown = useCallback(() => {
    const textToDownload = showSource ? sourceCode : markdown
    const baseFilename = getBaseFilename(filename)
    downloadTextFile(textToDownload, `${baseFilename}.md`)
  }, [showSource, sourceCode, markdown, filename])

  const handleDownloadMetadata = useCallback(() => {
    if (!metadata || metadata.length === 0) {
      alert('此文档没有元数据')
      return
    }
    const baseFilename = getBaseFilename(filename)
    const metadataJson = JSON.stringify(metadata, null, 2)
    downloadTextFile(metadataJson, `${baseFilename}_metadata.json`)
  }, [metadata, filename])

  // 清理后的 markdown（用于预览）
  const cleanedMarkdown = useMemo(() => {
    return cleanMarkdownDisplay(markdown)
  }, [markdown])

  // 解析 markdown 并关联 metadata
  // 将 markdown 按行分割，为每行关联对应的 metadata
  const parsedLines = useMemo(() => {
    const lines = cleanedMarkdown.split('\n')
    let currentMdIndex = 0

    return lines.map((line, index) => {
      // 跳过空行，不为空行创建块关联
      const isEmptyLine = !line.trim()

      if (isEmptyLine) {
        return {
          line,
          index,
          block: null,
          lineNumber: index + 1,
        }
      }

      // 查找当前 md_index 对应的块
      const block = metadata?.find(m => m.md_index === currentMdIndex)

      // 如果找到了匹配的块，增加 md_index（用于下一个非空行）
      if (block) {
        currentMdIndex++
      }

      return {
        line,
        index,
        block: block || null,
        lineNumber: index + 1,
        mdIndex: block ? currentMdIndex - 1 : -1,
      }
    })
  }, [cleanedMarkdown, metadata])

  // 合并连续的代码块行
  const mergedLines = useMemo(() => {
    const result: Array<typeof parsedLines[0] & { isInCodeBlock?: boolean; codeLang?: string }> = []
    let inCodeBlock = false
    let codeLang = ''
    let codeLines: string[] = []
    let codeBlockIndex = -1
    let codeBlock: any = null

    for (let i = 0; i < parsedLines.length; i++) {
      const parsed = parsedLines[i]
      const line = parsed.line

      // 检测代码块开始
      if (line.startsWith('```')) {
        if (inCodeBlock) {
          // 代码块结束
          result.push({
            ...parsed,
            line: codeLines.join('\n'),
            isInCodeBlock: true,
            codeLang,
            block: codeBlock,
          })
          codeLines = []
          inCodeBlock = false
          codeLang = ''
          codeBlock = null
        } else {
          // 代码块开始
          inCodeBlock = true
          codeLang = line.slice(3).trim() || 'text'
          codeBlockIndex = i
          codeBlock = parsed.block
        }
      } else if (inCodeBlock) {
        // 收集代码块内容
        codeLines.push(line)
      } else {
        result.push(parsed)
      }
    }

    return result
  }, [parsedLines])

  // 渲染单行内容
  const renderLine = useCallback((parsed: typeof mergedLines[0]) => {
    const { line, index, block, isInCodeBlock, codeLang } = parsed
    const isHighlighted = block && highlightedBlockId === block.block_id
    const isHovered = block && hoveredBlockId === block.block_id

    // 事件处理函数
    const handleClick = useCallback(() => {
      if (block) {
        onBlockClick?.(block.block_id)
      }
    }, [block, onBlockClick])

    const handleMouseEnter = useCallback(() => {
      if (block) {
        onBlockHover?.(block.block_id)
      }
    }, [block, onBlockHover])

    const handleMouseLeave = useCallback(() => {
      onBlockHover?.(undefined)
    }, [onBlockHover])

    // 基础样式类
    const baseClasses = 'transition-all duration-300 rounded-lg cursor-pointer'
    const stateClasses = isHighlighted
      ? 'bg-emerald-500/20 shadow-lg shadow-emerald-500/20 border-l-4 border-emerald-400 scale-[1.02]'
      : isHovered
      ? 'bg-secondary/70 border-l-4 border-emerald-400/60 scale-[1.01]'
      : 'hover:bg-secondary/40 border-l-4 border-transparent'

    // 代码块渲染
    if (isInCodeBlock) {
      return (
        <pre
          key={index}
          data-block-id={block?.block_id}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`${baseClasses} ${stateClasses} my-2 px-5 py-3 bg-muted rounded-lg font-mono text-sm overflow-x-auto`}
        >
          <code className={`language-${codeLang || 'text'}`}>{line}</code>
        </pre>
      )
    }

    // 空行渲染为换行
    if (!line.trim()) {
      return <br key={index} />
    }

    // 判断行类型
    const isHeading = /^#+\s/.test(line)
    const isList = /^\s*[-*]\s/.test(line) || /^\s*\d+\.\s/.test(line)
    const isHorizontalRule = /^---+$/.test(line)
    const isTable = /^\|/.test(line)

    // 提取内容（移除 markdown 标记）
    const headingMatch = line.match(/^(#+)\s+(.*)/)
    const listMatch = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)/)

    // 标题渲染
    if (isHeading && headingMatch) {
      const level = Math.min(headingMatch[1].length, 6)
      const Tag = `h${level}` as keyof JSX.IntrinsicElements
      const content = headingMatch[2] || ''

      const sizeClasses = {
        1: 'text-4xl font-bold',
        2: 'text-3xl font-semibold',
        3: 'text-2xl font-semibold',
        4: 'text-xl font-semibold',
        5: 'text-lg font-semibold',
        6: 'text-base font-semibold',
      }

      return (
        <Tag
          key={index}
          data-block-id={block?.block_id}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`${baseClasses} ${stateClasses} ${sizeClasses[level as keyof typeof sizeClasses]} px-5 py-3 my-2 break-words`}
        >
          {content}
        </Tag>
      )
    }

    // 列表渲染
    if (isList && listMatch) {
      const isOrdered = /^\d+\./.test(listMatch[2])
      const content = listMatch[3]

      return (
        <div
          key={index}
          data-block-id={block?.block_id}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`${baseClasses} ${stateClasses} px-5 py-2 my-1 ml-4 break-words`}
        >
          <span className="text-muted-foreground mr-2">
            {isOrdered ? `${listMatch[2]} ` : listMatch[2]}
          </span>
          <span>{content}</span>
        </div>
      )
    }

    // 表格行渲染
    if (isTable) {
      const isSeparator = /^\|[\s\-:]+\|$/.test(line)
      const cells = line.split('|').filter(c => c !== '').map(c => c.trim())

      if (isSeparator) {
        return <hr key={index} className="my-2 border-border" />
      }

      return (
        <div
          key={index}
          data-block-id={block?.block_id}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`${baseClasses} ${stateClasses} my-1`}
        >
          <div className="flex gap-2 px-4 py-2">
            {cells.map((cell, i) => (
              <div key={i} className="flex-1 text-sm">
                {cell}
              </div>
            ))}
          </div>
        </div>
      )
    }

    // 分隔线渲染
    if (isHorizontalRule) {
      return (
        <div
          key={index}
          data-block-id={block?.block_id}
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`${baseClasses} ${stateClasses} my-4`}
        >
          <hr className="border-border" />
        </div>
      )
    }

    // 普通段落渲染
    return (
      <p
        key={index}
        data-block-id={block?.block_id}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`${baseClasses} ${stateClasses} px-5 py-3 my-2 break-words whitespace-pre-wrap`}
      >
        {line}
      </p>
    )
  }, [highlightedBlockId, hoveredBlockId, onBlockClick, onBlockHover])

  const hasMetadata = metadata && metadata.length > 0

  return (
    <div className="flex h-full flex-col">
      {showHeader && (
        <div className="flex items-center justify-between border-b border-border bg-card p-4 rounded-t-lg">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSource(false)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-all ${
                !showSource
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-secondary hover:bg-secondary/80'
              }`}
            >
              <Eye className="h-4 w-4" />
              <span>预览</span>
            </button>
            <button
              onClick={() => setShowSource(true)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-all ${
                showSource
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-secondary hover:bg-secondary/80'
              }`}
            >
              <Code className="h-4 w-4" />
              <span>源码</span>
            </button>
            {hasMetadata && (
              <div className="ml-4 flex items-center gap-2 text-xs text-muted-foreground bg-secondary/50 px-3 py-1 rounded-full">
                <span>{metadata?.length} 个块</span>
              </div>
            )}
          </div>

          {showDownloadButton && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="flex items-center gap-2"
              >
                <Copy className="h-4 w-4" />
                <span>{copied ? '已复制' : '复制'}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadMarkdown}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                <span>MD</span>
              </Button>
              {hasMetadata && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadMetadata}
                  className="flex items-center gap-2"
                  title="下载元数据 JSON"
                >
                  <FileJson className="h-4 w-4" />
                  <span>元数据</span>
                </Button>
              )}
              {onClear && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClear}
                  className="flex items-center gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>清空</span>
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-auto bg-background">
        {!showSource ? (
          <div ref={contentContainerRef} className="p-6 min-h-full overflow-auto">
            <div className="prose prose-xl max-w-none dark:prose-invert text-lg leading-relaxed prose-headings:font-bold prose-p:my-4 prose-h1:text-4xl prose-h2:text-3xl prose-h3:text-2xl prose-h1:mt-8 prose-h2:mt-6 prose-h3:mt-4 prose-p:break-words prose-p:whitespace-pre-wrap prose-a:text-emerald-400 prose-a:no-underline hover:prose-a:underline prose-strong:text-foreground prose-headings:text-foreground">
              {mergedLines.map(renderLine)}
            </div>
          </div>
        ) : (
          <Textarea
            value={sourceCode}
            onChange={(e) => setSourceCode(e.target.value)}
            className="h-full resize-none border-0 rounded-none focus-visible:ring-0 font-mono text-base p-6"
            placeholder="Markdown 源码..."
          />
        )}
      </div>
    </div>
  )
}
