/**
 * 文件处理服务
 * 支持 PDF、Word (.docx)、图片 转 Markdown
 *
 * 注意：简化版本，移除 canvas 依赖
 * PDF 直接转 base64 发送给 OCR（DeepSeek-OCR 支持 PDF）
 */

import { FileType } from '@/types'
import mammoth from 'mammoth'

/**
 * 检测文件类型
 */
export function detectFileType(filename: string, mimeType: string): FileType {
  const ext = filename.toLowerCase().split('.').pop()

  if (ext === 'pdf') return 'pdf'
  if (ext === 'docx') return 'docx'
  if (
    ext === 'png' ||
    ext === 'jpg' ||
    ext === 'jpeg' ||
    ext === 'webp'
  ) return 'image'

  // 根据 MIME 类型检测
  if (mimeType === 'application/pdf') return 'pdf'
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )
    return 'docx'
  if (mimeType.startsWith('image/')) return 'image'

  return 'unknown'
}

/**
 * 将文件转换为 Buffer
 */
export async function fileToBuffer(file: File): Promise<Buffer> {
  const arrayBuffer = await file.arrayBuffer()
  return Buffer.from(arrayBuffer)
}

/**
 * 将 Buffer 转换为 Base64
 */
export function bufferToBase64(buffer: Buffer): string {
  return buffer.toString('base64')
}

/**
 * 处理 Word 文档 (.docx) 转 Markdown
 */
export async function convertDocxToMarkdown(
  buffer: Buffer
): Promise<{ success: boolean; markdown?: string; error?: string }> {
  try {
    const result = await mammoth.convertToMarkdown(buffer, {
      styleMap: [
        // 保留标题样式
        "p[style-name='Heading 1'] => h1:fresh",
        "p[style-name='Heading 2'] => h2:fresh",
        "p[style-name='Heading 3'] => h3:fresh",
        "p[style-name='Heading 4'] => h4:fresh",
        "p[style-name='Heading 5'] => h5:fresh",
        "p[style-name='Heading 6'] => h6:fresh",
      ],
      includeDefaultStyleMap: true,
      convertImage: mammoth.images.imgElement(function (image) {
        return image.read('base64').then(function (imageBuffer) {
          return {
            src: `data:${image.contentType};base64,${imageBuffer}`,
          }
        })
      }),
    })

    if (result.messages && result.messages.length > 0) {
      console.warn('Word 转换警告:', result.messages)
    }

    return {
      success: true,
      markdown: result.value,
    }
  } catch (error) {
    return {
      success: false,
      error: `Word 文档转换失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 将 PDF 直接转换为 Base64（不使用 pdfjs-dist）
 *
 * 说明：由于 DeepSeek-OCR 支持直接处理 PDF 文件，
 * 我们不需要预先转换 PDF 或获取页数，直接转换为 base64 即可。
 */
export async function convertPdfToBase64(
  buffer: Buffer,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<{ success: boolean; base64?: string; pages?: number; error?: string }> {
  try {
    console.log(`[PDF 处理] 开始处理 PDF 文件`)

    // 报告初始进度
    if (onProgress) {
      onProgress(1, 1)
    }

    // 直接将 PDF 转换为 base64
    // DeepSeek-OCR 支持直接处理 PDF 文件
    const base64 = buffer.toString('base64')

    console.log(`[PDF 处理] PDF 已转换为 base64，大小: ${Math.round(buffer.length / 1024)}KB`)

    // 返回结果（不获取页数，避免 pdfjs-dist 的 worker 问题）
    return {
      success: true,
      base64,
      pages: undefined, // 我们无法轻松获取页数，但这不影响转换
    }
  } catch (error) {
    return {
      success: false,
      error: `PDF 处理失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 将图片文件转换为 Base64（不含 data URI 前缀）
 * 简化版本：直接返回原始 base64，让浏览器处理格式转换
 */
export async function convertImageToBase64(
  buffer: Buffer,
  mimeType: string
): Promise<{ success: boolean; base64?: string; error?: string }> {
  try {
    // 验证是否为支持的图片格式
    const supportedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
    if (!supportedTypes.includes(mimeType)) {
      return {
        success: false,
        error: `不支持的图片格式: ${mimeType}`,
      }
    }

    // 直接返回 base64
    // DeepSeek-OCR 支持多种图片格式
    return {
      success: true,
      base64: buffer.toString('base64'),
    }
  } catch (error) {
    return {
      success: false,
      error: `图片转换失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 格式化纯文本为 Markdown
 * 用于 OCR 返回纯文本时的轻量格式化
 */
export function formatTextToMarkdown(text: string): string {
  let markdown = text

  // 标题检测（全大写或以 # 开头的行）
  markdown = markdown.replace(/^(#{1,6}\s+.+)$/gm, (match) => match)

  // 列表检测
  markdown = markdown.replace(/^(\d+\.|\-|\*)\s+/gm, (match) => match + ' ')

  // 段落（连续空行分段）
  markdown = markdown.replace(/\n{3,}/g, '\n\n')

  return markdown.trim()
}

/**
 * 并发控制：将数组分批处理
 */
export async function processBatch<T, R>(
  items: T[],
  batchSize: number,
  processor: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = []

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize)
    const batchResults = await Promise.all(
      batch.map((item, idx) => processor(item, i + idx))
    )
    results.push(...batchResults)
  }

  return results
}
