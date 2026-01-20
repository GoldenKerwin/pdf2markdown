/**
 * ============================================
 * Premium Header Component
 * ============================================
 * Apple-inspired navigation header with:
 * - Glass morphism effect
 * - Subtle depth and shadows
 * - Smooth transitions
 * - Premium typography
 */

import { FileText } from 'lucide-react'
import { cn } from '@/lib/utils'

interface HeaderProps {
  className?: string
}

export function Header({ className }: HeaderProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full',
        'border-b border-border/50 bg-background/80 backdrop-blur-xl',
        'shadow-lg shadow-black/5',
        'transition-all duration-300',
        className
      )}
    >
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo and title */}
          <div className="flex items-center gap-4">
            {/* Icon container with gradient glow */}
            <div className="relative group">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl blur-xl group-hover:blur-2xl transition-all duration-500" />
              <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/90 shadow-lg shadow-primary/20 group-hover:shadow-xl group-hover:shadow-primary/30 transition-all duration-300 group-hover:scale-105">
                <FileText className="h-6 w-6 text-background" />
              </div>
            </div>

            {/* Title and subtitle */}
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                文档转 Markdown
              </h1>
              <p className="text-xs text-muted-foreground font-medium tracking-wide">
                PDF / Word / 图片 转 Markdown
              </p>
            </div>
          </div>

          {/* Version badge */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/50 text-xs font-medium text-muted-foreground">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>v1.0.0</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
