/**
 * 文件转换 API (SSE 流式响应)
 * POST /api/convert/stream
 *
 * 使用 Server-Sent Events (SSE) 实现实时进度通知
 * 支持 PDF 页数范围选择
 */

import { NextRequest } from 'next/server'
import {
  detectFileType,
  fileToBuffer,
  convertDocxToMarkdown,
  convertImageToBase64,
} from '@/lib/file-processor'
import { processPdfByPages, getPdfPageCount } from '@/lib/pdf-processor'
import { callDeepSeekOCR } from '@/lib/siliconflow'
import { parseDeepSeekOCR, cleanMarkdown, aggregatePages, type ParsedDocument } from '@/lib/ocr-parser'
import { cleanMarkdown as cleanMarkdownAdvanced } from '@/lib/markdown-cleaner'
import type { BlockMetadata } from '@/types'

// 配置
const MAX_FILE_SIZE = 30 * 1024 * 1024 // 30MB

/**
 * 辅助函数：将 PDF buffer 转换为 Markdown（单页，带解析）
 */
async function convertPdfPageToMarkdownWithParsing(
  pdfBuffer: Buffer,
  pageNumber: number
): Promise<{ success: boolean; markdown?: string; metadata?: BlockMetadata[]; error?: string }> {
  try {
    const base64 = pdfBuffer.toString('base64')

    const result = await callDeepSeekOCR(
      base64,
      '<image>\n<|grounding|>Convert the document to markdown with structure. Preserve headings, lists, tables, and images.',
      { fileType: 'pdf' }
    )

    if (!result.success || !result.markdown) {
      return result
    }

    const parsed = parseDeepSeekOCR(result.markdown, pageNumber)

    return {
      success: true,
      markdown: parsed.markdown,
      metadata: parsed.metadata as BlockMetadata[],
    }
  } catch (error) {
    return {
      success: false,
      error: `页面 ${pageNumber} 转换失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 处理 PDF 文件（支持页数范围）
 */
async function processPdfWithMetadata(
  buffer: Buffer,
  startPage: number,
  endPage: number,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<{ success: boolean; markdown?: string; metadata?: BlockMetadata[]; pageCount?: number; error?: string }> {
  try {
    const pageResults: ParsedDocument[] = []

    // 分页处理函数
    const pageProcessor = async (pdfBuffer: Buffer, pageNumber: number, totalPages: number) => {
      const result = await convertPdfPageToMarkdownWithParsing(pdfBuffer, pageNumber)

      if (result.success && result.markdown) {
        pageResults.push({
          markdown: result.markdown!,
          metadata: result.metadata! || [],
        })
      }

      if (onProgress) {
        onProgress(pageNumber, totalPages)
      }

      return result
    }

    const pdfResult = await processPdfByPages(
      buffer,
      pageProcessor,
      onProgress,
      2, // 每次最多处理 2 页
      startPage, // 新增：起始页
      endPage    // 新增：结束页
    )

    if (!pdfResult.success) {
      return {
        success: false,
        error: pdfResult.error || 'PDF 转换失败',
      }
    }

    // 聚合所有页面的 Markdown 和元数据
    const aggregated = aggregatePages(pageResults)

    return {
      success: true,
      markdown: aggregated.markdown,
      metadata: aggregated.metadata as BlockMetadata[],
      pageCount: pageResults.length,
    }
  } catch (error) {
    return {
      success: false,
      error: `PDF 处理失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 发送 SSE 事件
 */
function sendSSEEvent(
  controller: ReadableStreamDefaultController,
  event: string,
  data: any
) {
  const sseData = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
  controller.enqueue(new TextEncoder().encode(sseData))
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()

  // 创建 SSE 流
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        // 解析表单数据
        const formData = await request.formData()
        const file = formData.get('file') as File | null
        const startPageStr = formData.get('startPage') as string | null
        const endPageStr = formData.get('endPage') as string | null

        // 验证文件
        if (!file) {
          sendSSEEvent(controller, 'error', { error: '未找到上传的文件' })
          controller.close()
          return
        }

        // 检查文件大小
        if (file.size > MAX_FILE_SIZE) {
          sendSSEEvent(controller, 'error', {
            error: `文件过大，最大支持 ${Math.floor(MAX_FILE_SIZE / 1024 / 1024)}MB`
          })
          controller.close()
          return
        }

        // 检测文件类型
        const fileType = detectFileType(file.name, file.type)
        if (fileType === 'unknown') {
          sendSSEEvent(controller, 'error', {
            error: '不支持的文件类型，仅支持 PDF、Word (.docx) 和图片'
          })
          controller.close()
          return
        }

        // 将文件转换为 Buffer
        const buffer = await fileToBuffer(file)

        // 发送开始事件
        sendSSEEvent(controller, 'start', {
          filename: file.name,
          fileType,
        })

        let markdown = ''
        let metadata: BlockMetadata[] = []
        let pageCount = 0

        // 根据文件类型进行处理
        switch (fileType) {
          case 'docx': {
            sendSSEEvent(controller, 'progress', {
              message: '正在转换 Word 文档...',
              currentPage: 0,
              totalPages: 1,
            })

            const result = await convertDocxToMarkdown(buffer)

            if (!result.success) {
              sendSSEEvent(controller, 'error', {
                error: result.error || 'Word 文档转换失败'
              })
              controller.close()
              return
            }

            // 使用高级清理器（支持HTML表格转换）
            markdown = cleanMarkdownAdvanced(result.markdown || '')
            metadata = []

            sendSSEEvent(controller, 'progress', {
              message: 'Word 文档转换完成',
              currentPage: 1,
              totalPages: 1,
            })
            break
          }

          case 'pdf': {
            // 获取 PDF 总页数
            const totalPdfPages = await getPdfPageCount(buffer)

            // 解析页数范围
            let startPage = 1
            let endPage = totalPdfPages

            if (startPageStr && endPageStr) {
              startPage = parseInt(startPageStr, 10)
              endPage = parseInt(endPageStr, 10)

              // 验证页数范围
              if (startPage < 1) startPage = 1
              if (endPage > totalPdfPages) endPage = totalPdfPages
              if (startPage > endPage) startPage = endPage
            }

            sendSSEEvent(controller, 'pageInfo', {
              totalPages: totalPdfPages,
              startPage,
              endPage,
              pagesToConvert: endPage - startPage + 1,
            })

            sendSSEEvent(controller, 'progress', {
              message: `正在转换第 ${startPage}-${endPage} 页（共 ${totalPdfPages} 页）...`,
              currentPage: startPage,
              totalPages: endPage,
            })

            const pdfResult = await processPdfWithMetadata(
              buffer,
              startPage,
              endPage,
              (currentPage) => {
                sendSSEEvent(controller, 'progress', {
                  message: `正在转换第 ${currentPage}/${endPage} 页...`,
                  currentPage,
                  totalPages: endPage,
                })
              }
            )

            if (!pdfResult.success || !pdfResult.markdown) {
              sendSSEEvent(controller, 'error', {
                error: pdfResult.error || 'PDF 转换失败'
              })
              controller.close()
              return
            }

            markdown = pdfResult.markdown
            metadata = pdfResult.metadata || []
            pageCount = pdfResult.pageCount || 0
            break
          }

          case 'image': {
            sendSSEEvent(controller, 'progress', {
              message: '正在转换图片...',
              currentPage: 0,
              totalPages: 1,
            })

            const imageResult = await convertImageToBase64(buffer, file.type)
            if (!imageResult.success || !imageResult.base64) {
              sendSSEEvent(controller, 'error', {
                error: imageResult.error || '图片处理失败'
              })
              controller.close()
              return
            }

            const ocrResult = await callDeepSeekOCR(
              imageResult.base64,
              '<image>\n<|grounding|>Convert the document to markdown. Preserve structure and formatting.'
            )

            if (!ocrResult.success) {
              sendSSEEvent(controller, 'error', {
                error: ocrResult.error || '图片 OCR 识别失败'
              })
              controller.close()
              return
            }

            const parsed = parseDeepSeekOCR(ocrResult.markdown || '', 1)
            markdown = parsed.markdown
            metadata = parsed.metadata as BlockMetadata[]

            sendSSEEvent(controller, 'progress', {
              message: '图片转换完成',
              currentPage: 1,
              totalPages: 1,
            })
            break
          }

          default: {
            sendSSEEvent(controller, 'error', {
              error: '不支持的文件类型'
            })
            controller.close()
            return
          }
        }

        // 最终清理（使用高级清理器确保HTML表格被正确转换）
        markdown = cleanMarkdownAdvanced(markdown)

        // 检查转换结果
        if (!markdown || markdown.trim().length === 0) {
          sendSSEEvent(controller, 'error', {
            error: '转换失败：未能提取到任何内容'
          })
          controller.close()
          return
        }

        const duration = Date.now() - startTime

        // 发送完成事件
        sendSSEEvent(controller, 'complete', {
          markdown,
          metadata,
          meta: {
            filename: file.name,
            type: fileType,
            pages: pageCount > 0 ? pageCount : undefined,
            duration,
          },
        })

        controller.close()
      } catch (error) {
        console.error('[SSE] 发生错误:', error)
        sendSSEEvent(controller, 'error', {
          error: `服务器错误: ${error instanceof Error ? error.message : '未知错误'}`
        })
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

export const dynamic = 'force-dynamic'
