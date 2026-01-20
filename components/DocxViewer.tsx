/**
 * ============================================
 * DOCX Viewer Component
 * ============================================
 * Placeholder for Word document preview
 */

'use client'

import { File } from 'lucide-react'

export function DocxViewer() {
  return (
    <div className="flex h-full items-center justify-center p-12">
      <div className="text-center max-w-md">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-blue-500/10 mb-6">
          <File className="h-10 w-10 text-blue-500" />
        </div>
        <h3 className="text-xl font-semibold mb-3">Word 文档预览</h3>
        <p className="text-muted-foreground mb-6">
          Word 文档预览功能正在开发中
        </p>
        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary/50 border border-border/30">
            <span>✓ 已成功转换</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary/50 border border-border/30">
            <span>✓ Markdown 可用</span>
          </div>
        </div>
      </div>
    </div>
  )
}
