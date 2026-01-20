/**
 * 获取 PDF 页数 API
 * POST /api/pdf/page-count
 *
 * 用于在上传 PDF 文件后获取总页数
 */

import { NextRequest, NextResponse } from 'next/server'
import { fileToBuffer } from '@/lib/file-processor'
import { getPdfPageCount } from '@/lib/pdf-processor'

const MAX_FILE_SIZE = 30 * 1024 * 1024 // 30MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({
        success: false,
        error: '未找到上传的文件'
      }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        success: false,
        error: `文件过大，最大支持 ${Math.floor(MAX_FILE_SIZE / 1024 / 1024)}MB`
      }, { status: 400 })
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({
        success: false,
        error: '仅支持 PDF 文件'
      }, { status: 400 })
    }

    const buffer = await fileToBuffer(file)
    const pageCount = await getPdfPageCount(buffer)

    return NextResponse.json({
      success: true,
      pageCount
    })
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取页数失败'
    }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
