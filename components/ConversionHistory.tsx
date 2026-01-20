/**
 * ============================================
 * Premium Conversion History Component
 * ============================================
 * Apple-inspired history sidebar with:
 * - Smooth enter/exit animations
 * - Hover lift effects
 * - Status indicators with glow
 * - Premium card treatments
 */

'use client'

import { Clock, FileText, Trash2, CheckCircle, XCircle } from 'lucide-react'
import { formatTimestamp, cn } from '@/lib/utils'
import type { ConversionResult } from '@/types'

interface ConversionHistoryProps {
  history: ConversionResult[]
  onSelect: (result: ConversionResult) => void
  onDelete: (id: string) => void
}

export function ConversionHistory({
  history,
  onSelect,
  onDelete,
}: ConversionHistoryProps) {
  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center animate-fade-in">
        <div className="relative mb-4">
          <div className="absolute inset-0 bg-primary/5 rounded-full blur-2xl" />
          <Clock className="relative h-12 w-12 text-muted-foreground/40" />
        </div>
        <h3 className="mb-2 font-semibold text-foreground/70">暂无转换历史</h3>
        <p className="text-sm text-muted-foreground">
          转换的文档会显示在这里
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        转换历史
      </h3>
      <div className="space-y-2">
        {history.map((item, index) => (
          <div
            key={item.id}
            className="group relative flex cursor-pointer items-start gap-3 rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm p-3 shadow-sm hover-lift animate-slide-in-left"
            style={{
              animationDelay: `${index * 50}ms`,
            }}
            onClick={() => item.success && onSelect(item)}
          >
            {/* Status icon with glow */}
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-secondary/50 border border-border/30">
              {item.success ? (
                <div className="relative">
                  <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-md" />
                  <CheckCircle className="relative h-5 w-5 text-emerald-500" />
                </div>
              ) : (
                <div className="relative">
                  <div className="absolute inset-0 bg-destructive/20 rounded-full blur-md" />
                  <XCircle className="relative h-5 w-5 text-destructive" />
                </div>
              )}
            </div>

            {/* File information */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                {item.meta.filename}
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="px-2 py-0.5 rounded-md bg-secondary/50 border border-border/30 font-medium uppercase">
                  {item.meta.type}
                </span>
                {item.meta.pages && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <span>{item.meta.pages} 页</span>
                  </>
                )}
                <span className="w-1 h-1 rounded-full bg-border" />
                <span>{formatTimestamp(item.meta.timestamp)}</span>
              </div>
              {!item.success && (
                <p className="text-xs text-destructive/80">{item.error}</p>
              )}
            </div>

            {/* Delete button */}
            <button
              onClick={(e) => {
                e.stopPropagation()
                onDelete(item.id)
              }}
              className="opacity-0 group-hover:opacity-100 transition-all duration-200 p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
              title="删除记录"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
