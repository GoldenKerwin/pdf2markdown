/**
 * ============================================
 * Premium Progress Component
 * ============================================
 * Apple-inspired progress bar with:
 * - Smooth spring animations
 * - Subtle glow effect
 * - Premium track styling
 * - Shimmer effect on fill
 */

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number
  max?: number
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, max = 100, ...props }, ref) => {
    const percentage = max > 0 ? (value / max) * 100 : 0

    return (
      <div
        ref={ref}
        className={cn(
          'relative h-2 w-full overflow-hidden rounded-full',
          'bg-secondary/50 border border-border/50',
          'shadow-inner',
          className
        )}
        {...props}
      >
        {/* Progress fill with shimmer effect */}
        <div
          className="h-full rounded-full bg-primary transition-all duration-500 ease-out relative overflow-hidden"
          style={{
            width: `${Math.min(percentage, 100)}%`,
            boxShadow: '0 0 20px hsl(var(--primary) / 0.3)',
          }}
        >
          {/* Shimmer overlay */}
          <div
            className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite]"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)',
            }}
          />
        </div>
      </div>
    )
  }
)
Progress.displayName = 'Progress'

export { Progress }
