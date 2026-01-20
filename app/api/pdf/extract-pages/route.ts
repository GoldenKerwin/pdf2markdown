/**
 * 提取 PDF 指定页面 API
 * POST /api/pdf/extract-pages
 *
 * 用于从原始 PDF 中提取指定页面范围，返回只包含这些页面的新 PDF
 */

import { NextRequest, NextResponse } from 'next/server'
import { fileToBuffer } from '@/lib/file-processor'
import { PDFDocument } from 'pdf-lib'

const MAX_FILE_SIZE = 30 * 1024 * 1024 // 30MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const startPageStr = formData.get('startPage') as string | null
    const endPageStr = formData.get('endPage') as string | null

    if (!file) {
      return NextResponse.json({
        success: false,
        error: '未找到上传的文件'
      }, { status: 400 })
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({
        success: false,
        error: '仅支持 PDF 文件'
      }, { status: 400 })
    }

    // 解析页数范围
    const startPage = startPageStr ? parseInt(startPageStr, 10) : 1
    const endPage = endPageStr ? parseInt(endPageStr, 10) : undefined

    // 获取 PDF buffer
    const buffer = await fileToBuffer(file)

    // 加载原始 PDF
    const pdfDoc = await PDFDocument.load(buffer)
    const totalPages = pdfDoc.getPageCount()

    // 确定要提取的页面范围
    let actualStartPage = startPage
    let actualEndPage = endPage !== undefined ? endPage : totalPages

    // 验证并调整页数范围
    if (actualStartPage < 1) actualStartPage = 1
    if (actualEndPage > totalPages) actualEndPage = totalPages
    if (actualStartPage > actualEndPage) actualStartPage = actualEndPage

    console.log(`[PDF Extract] 提取第 ${actualStartPage}-${actualEndPage} 页，共 ${totalPages} 页`)

    // 创建新 PDF 文档
    const newPdf = await PDFDocument.create()

    // 计算要复制的页面索引（PDF 页码从 0 开始）
    const pageIndices: number[] = []
    for (let i = actualStartPage - 1; i < actualEndPage; i++) {
      pageIndices.push(i)
    }

    // 复制页面到新文档
    const copiedPages = await newPdf.copyPages(pdfDoc, pageIndices)
    copiedPages.forEach(page => newPdf.addPage(page))

    // 保存为新 PDF
    const newPdfBytes = await newPdf.save()
    const newPdfBuffer = Buffer.from(newPdfBytes)

    console.log(`[PDF Extract] 成功提取 ${pageIndices.length} 页，大小: ${Math.round(newPdfBuffer.length / 1024)}KB`)

    // 返回 PDF buffer
    return new NextResponse(newPdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="extracted_${actualStartPage}-${actualEndPage}.pdf"`,
        'Content-Length': newPdfBuffer.length.toString(),
      },
    })
  } catch (error) {
    console.error('[PDF Extract] 提取页面失败:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '提取页面失败'
    }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
