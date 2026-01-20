/**
 * ============================================
 * Premium Button Component
 * ============================================
 * Apple-inspired button design with:
 * - Smooth hover and active states
 * - Subtle scale transformations
 * - Premium shadow and depth
 * - Focus-visible enhancements
 */

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive'
  size?: 'default' | 'sm' | 'lg'
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        className={cn(
          // Base styles - premium foundation
          'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium',
          'transition-all duration-200 ease-out',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          'disabled:pointer-events-none disabled:opacity-50',
          'active:scale-[0.97]',
          // Variant styles
          {
            // Default variant - high contrast white
            'bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5':
              variant === 'default',
            // Outline variant - clean border
            'border-2 border-border bg-background hover:bg-secondary hover:border-border/70 hover:-translate-y-0.5 hover:shadow-md':
              variant === 'outline',
            // Ghost variant - minimal
            'hover:bg-secondary/80 hover:-translate-y-0.5':
              variant === 'ghost',
            // Destructive variant - red accent
            'bg-destructive text-destructive-foreground shadow-lg shadow-destructive/20 hover:bg-destructive/90 hover:shadow-xl hover:shadow-destructive/30 hover:-translate-y-0.5':
              variant === 'destructive',
          },
          // Size styles
          {
            'h-10 px-5 py-2': size === 'default',
            'h-9 px-4 py-1.5 text-xs': size === 'sm',
            'h-12 px-8 py-3 text-base': size === 'lg',
          },
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
