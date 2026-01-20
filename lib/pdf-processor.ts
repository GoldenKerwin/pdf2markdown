/**
 * PDF 分页处理模块
 * 使用 pdf-lib 在服务端处理 PDF
 * 不依赖 pdfjs-dist 的 worker
 *
 * 新增功能：支持指定页数范围处理
 */

import { PDFDocument } from 'pdf-lib'

/**
 * 获取 PDF 页数
 */
export async function getPdfPageCount(buffer: Buffer): Promise<number> {
  try {
    const pdfDoc = await PDFDocument.load(buffer)
    const pageCount = pdfDoc.getPageCount()
    console.log(`[PDF] 文档共 ${pageCount} 页`)
    return pageCount
  } catch (error) {
    console.error('[PDF] 获取页数失败:', error)
    throw new Error(`获取 PDF 页数失败: ${error instanceof Error ? error.message : '未知错误'}`)
  }
}

/**
 * 从 PDF 中提取指定页，返回新的 PDF buffer
 */
export async function extractPdfPage(
  buffer: Buffer,
  pageNumber: number
): Promise<{ success: boolean; pageBuffer?: Buffer; error?: string }> {
  try {
    // 加载原始 PDF
    const pdfDoc = await PDFDocument.load(buffer)
    const totalPages = pdfDoc.getPageCount()

    if (pageNumber < 1 || pageNumber > totalPages) {
      return {
        success: false,
        error: `页码 ${pageNumber} 超出范围（1-${totalPages}）`,
      }
    }

    // 创建新的 PDF 文档
    const newPdf = await PDFDocument.create()

    // 复制指定页到新文档（PDF 页码从 0 开始）
    const [page] = await newPdf.copyPages(pdfDoc, [pageNumber - 1])
    newPdf.addPage(page)

    // 保存为新 buffer
    const newPdfBytes = await newPdf.save()
    const newPdfBuffer = Buffer.from(newPdfBytes)

    console.log(`[PDF] 成功提取第 ${pageNumber} 页`)

    return {
      success: true,
      pageBuffer: newPdfBuffer,
    }
  } catch (error) {
    return {
      success: false,
      error: `提取第 ${pageNumber} 页失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}

/**
 * 分页处理 PDF 并批量转换为 Markdown
 *
 * 新增参数：
 * @param startPage - 起始页码（从1开始，默认1）
 * @param endPage - 结束页码（默认为总页数）
 *
 * 流程：
 * 1. 获取 PDF 总页数
 * 2. 根据页数范围处理每一页
 *    a. 提取为独立的 PDF 文件
 *    b. 调用 OCR API 处理该页
 *    c. 收集结果
 * 3. 拼接所有页面的 Markdown
 */
export async function processPdfByPages(
  buffer: Buffer,
  ocrFunction: (pdfBuffer: Buffer, pageNumber: number) => Promise<{ success: boolean; markdown?: string; error?: string }>,
  onProgress?: (currentPage: number, totalPages: number) => void,
  maxConcurrent: number = 2,
  startPage: number = 1,
  endPage?: number
): Promise<{ success: boolean; markdown?: string; pageCount?: number; error?: string }> {
  try {
    console.log('[PDF] 开始分页处理 PDF')

    // 获取 PDF 页数（使用 pdf-lib）
    const pdfDoc = await PDFDocument.load(buffer)
    const totalPdfPages = pdfDoc.getPageCount()

    // 确定处理范围
    let actualStartPage = startPage
    let actualEndPage = endPage !== undefined ? endPage : totalPdfPages

    // 验证并调整页数范围
    if (actualStartPage < 1) actualStartPage = 1
    if (actualEndPage > totalPdfPages) actualEndPage = totalPdfPages
    if (actualStartPage > actualEndPage) actualStartPage = actualEndPage

    const pagesToProcess = actualEndPage - actualStartPage + 1

    console.log(`[PDF] 文档共 ${totalPdfPages} 页，准备处理第 ${actualStartPage}-${actualEndPage} 页（共 ${pagesToProcess} 页）`)

    const results: Array<{ pageNum: number; markdown: string }> = []

    // 分批处理页面（避免并发过多）
    // 注意：pageNum 是从 actualStartPage 开始的，不是从1开始
    for (let offset = 0; offset < pagesToProcess; offset += maxConcurrent) {
      const batch = []
      const batchEnd = Math.min(offset + maxConcurrent, pagesToProcess)

      for (let j = offset; j < batchEnd; j++) {
        const pageNum = actualStartPage + j  // 计算实际页码
        batch.push(
          (async () => {
            try {
              console.log(`[PDF] 开始提取第 ${pageNum}/${actualEndPage} 页`)

              // 提取当前页
              const extractResult = await extractPdfPage(buffer, pageNum)

              if (!extractResult.success || !extractResult.pageBuffer) {
                return {
                  pageNum,
                  success: false,
                  error: extractResult.error || '提取页面失败',
                }
              }

              // 调用 OCR 处理当前页
              console.log(`[PDF] 开始 OCR 第 ${pageNum}/${actualEndPage} 页`)
              const ocrResult = await ocrFunction(extractResult.pageBuffer, pageNum)

              if (ocrResult.success && ocrResult.markdown) {
                console.log(`[PDF] 第 ${pageNum}/${actualEndPage} 页处理完成`)
                return {
                  pageNum,
                  success: true,
                  markdown: ocrResult.markdown,
                }
              } else {
                console.error(`[PDF] 第 ${pageNum} 页 OCR 失败: ${ocrResult.error}`)
                return {
                  pageNum,
                  success: false,
                  error: ocrResult.error || 'OCR 失败',
                }
              }
            } catch (error) {
              console.error(`[PDF] 第 ${pageNum} 页处理异常:`, error)
              return {
                pageNum,
                success: false,
                error: String(error),
              }
            }
          })()
        )
      }

      // 等待当前批次完成
      const batchResults = await Promise.all(batch)

      // 处理批次结果
      for (const result of batchResults as any) {
        if (result.success && result.markdown) {
          results.push({
            pageNum: result.pageNum,
            markdown: result.markdown,
          })
        } else {
          // 即使失败也记录
          results.push({
            pageNum: result.pageNum,
            markdown: `_第 ${result.pageNum} 页处理失败: ${result.error || '未知错误'}_`,
          })
        }
      }

      // 报告进度（使用实际页码）
      if (onProgress) {
        const currentPage = actualStartPage + batchEnd - 1
        onProgress(currentPage, actualEndPage)
      }
    }

    // 拼接所有页面的结果
    const finalMarkdown = results
      .map(({ pageNum, markdown }) => `## 第 ${pageNum} 页\n\n${markdown}`)
      .join('\n\n---\n\n')

    console.log(`[PDF] 所有页面处理完成，共 ${results.length}/${pagesToProcess} 页`)

    return {
      success: true,
      markdown: finalMarkdown,
      pageCount: pagesToProcess,  // 返回实际处理的页数
    }
  } catch (error) {
    return {
      success: false,
      error: `PDF 分页处理失败: ${error instanceof Error ? error.message : '未知错误'}`,
    }
  }
}
