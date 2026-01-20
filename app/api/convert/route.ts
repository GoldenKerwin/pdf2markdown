/**
 * 文件转换 API
 * POST /api/convert
 *
 * 支持 PDF、Word (.docx)、图片 转 Markdown
 * 使用智能标签解析，生成纯净 Markdown 和元数据
 *
 * 高级模式功能：
 * - 纯净 Markdown 文档（不含任何 raw 标签）
 * - 完整的元数据 JSON（包含 bbox 坐标，用于前端高亮匹配）
 */

import { NextRequest, NextResponse } from 'next/server'
import type { ConvertApiResponse, BlockMetadata } from '@/types'
import {
  detectFileType,
  fileToBuffer,
  convertDocxToMarkdown,
  convertImageToBase64,
} from '@/lib/file-processor'
import { processPdfByPages } from '@/lib/pdf-processor'
import { callDeepSeekOCR } from '@/lib/siliconflow'
import { parseDeepSeekOCR, cleanMarkdown, aggregatePages, type ParsedDocument } from '@/lib/ocr-parser'

// 配置
const MAX_FILE_SIZE = 30 * 1024 * 1024 // 30MB

/**
 * 辅助函数：将 PDF buffer 转换为 Markdown（单页，带解析）
 * 返回：纯净 Markdown + 元数据
 */
async function convertPdfPageToMarkdownWithParsing(
  pdfBuffer: Buffer,
  pageNumber: number
): Promise<{ success: boolean; markdown?: string; metadata?: BlockMetadata[]; error?: string }> {
  try {
    // 转换为 base64
    const base64 = pdfBuffer.toString('base64')

    // 调用 OCR
    const result = await callDeepSeekOCR(
      base64,
      '<image>\n<|grounding|>Convert the document to markdown with structure. Preserve headings, lists, tables, and images.',
      { fileType: 'pdf' }
    )

    if (!result.success || !result.markdown) {
      return result
    }

    // 解析 OCR 输出（提取标签和 bbox）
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
 * 处理 PDF 文件（支持元数据聚合）
 */
async function processPdfWithMetadata(
  buffer: Buffer,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<{ success: boolean; markdown?: string; metadata?: BlockMetadata[]; pageCount?: number; error?: string }> {
  try {
    // 存储每页的解析结果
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

      // 进度回调
      if (onProgress) {
        onProgress(pageNumber, totalPages)
      }

      return result
    }

    // 使用分页处理函数（支持全部页数）
    const pdfResult = await processPdfByPages(
      buffer,
      pageProcessor,
      onProgress,
      2, // 每次最多处理 2 页
      1, // startPage: 默认从第1页开始
      undefined // endPage: 默认处理到最后一页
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
      pageCount: aggregated.totalPages,
    }
  } catch (error) {
    return {
      success: false,
      error: `PDF 处理失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()

  try {
    // 解析表单数据
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    // 验证文件
    if (!file) {
      return NextResponse.json<ConvertApiResponse>({
        success: false,
        error: '未找到上传的文件',
      }, { status: 400 })
    }

    // 检查文件大小
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json<ConvertApiResponse>({
        success: false,
        error: `文件过大，最大支持 ${Math.floor(MAX_FILE_SIZE / 1024 / 1024)}MB`,
      }, { status: 400 })
    }

    // 检测文件类型
    const fileType = detectFileType(file.name, file.type)
    if (fileType === 'unknown') {
      return NextResponse.json<ConvertApiResponse>({
        success: false,
        error: '不支持的文件类型，仅支持 PDF、Word (.docx) 和图片',
      }, { status: 400 })
    }

    // 将文件转换为 Buffer
    const buffer = await fileToBuffer(file)
    let markdown = ''
    let metadata: BlockMetadata[] = []
    let pageCount = 0

    // 根据文件类型进行处理
    switch (fileType) {
      case 'docx': {
        // Word 文档转换
        console.log(`[转换] 开始处理 Word 文档: ${file.name}`)
        const result = await convertDocxToMarkdown(buffer)

        if (!result.success) {
          return NextResponse.json<ConvertApiResponse>({
            success: false,
            error: result.error || 'Word 文档转换失败',
          }, { status: 500 })
        }

        // 清理 Word 输出
        markdown = cleanMarkdown(result.markdown || '')
        // Word 文档不包含 bbox 元数据
        metadata = []
        break
      }

      case 'pdf': {
        // PDF 转换：分页处理 + 标签解析 + 元数据聚合
        console.log(`[转换] 开始处理 PDF 文档: ${file.name}`)

        const pdfResult = await processPdfWithMetadata(
          buffer,
          (currentPage, totalPages) => {
            console.log(`[转换] PDF 处理进度: ${currentPage}/${totalPages}`)
          }
        )

        if (!pdfResult.success || !pdfResult.markdown) {
          return NextResponse.json<ConvertApiResponse>({
            success: false,
            error: pdfResult.error || 'PDF 转换失败',
          }, { status: 500 })
        }

        markdown = pdfResult.markdown
        metadata = pdfResult.metadata || []
        pageCount = pdfResult.pageCount || 0
        break
      }

      case 'image': {
        // 图片 OCR
        console.log(`[转换] 开始处理图片: ${file.name}`)

        const imageResult = await convertImageToBase64(buffer, file.type)
        if (!imageResult.success || !imageResult.base64) {
          return NextResponse.json<ConvertApiResponse>({
            success: false,
            error: imageResult.error || '图片处理失败',
          }, { status: 500 })
        }

        const ocrResult = await callDeepSeekOCR(
          imageResult.base64,
          '<image>\n<|grounding|>Convert the document to markdown. Preserve structure and formatting.'
        )

        if (!ocrResult.success) {
          return NextResponse.json<ConvertApiResponse>({
            success: false,
            error: ocrResult.error || '图片 OCR 识别失败',
          }, { status: 500 })
        }

        // 解析图片 OCR 结果（提取元数据）
        const parsed = parseDeepSeekOCR(ocrResult.markdown || '', 1)
        markdown = parsed.markdown
        metadata = parsed.metadata as BlockMetadata[]
        break
      }

      default: {
        return NextResponse.json<ConvertApiResponse>({
          success: false,
          error: '不支持的文件类型',
        }, { status: 400 })
      }
    }

    // 最终清理（移除所有残留的特殊标记）
    markdown = cleanMarkdown(markdown)

    // 检查转换结果
    if (!markdown || markdown.trim().length === 0) {
      return NextResponse.json<ConvertApiResponse>({
        success: false,
        error: '转换失败：未能提取到任何内容',
      }, { status: 500 })
    }

    const duration = Date.now() - startTime
    console.log(`[转换] 完成，耗时: ${duration}ms`)
    console.log(`[转换] 提取了 ${metadata.length} 个元数据块`)

    // 返回成功结果（包含 Markdown 和元数据）
    return NextResponse.json<ConvertApiResponse>({
      success: true,
      markdown,
      metadata,  // 新增：返回元数据 JSON
      meta: {
        filename: file.name,
        type: fileType,
        pages: pageCount > 0 ? pageCount : undefined,
      },
    })
  } catch (error) {
    console.error('[转换] 发生错误:', error)

    return NextResponse.json<ConvertApiResponse>({
      success: false,
      error: `服务器错误: ${error instanceof Error ? error.message : '未知错误'}`,
    }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
