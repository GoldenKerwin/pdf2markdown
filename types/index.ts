// 文件类型
export type FileType = 'pdf' | 'docx' | 'image' | 'unknown'

// 图片格式
export type ImageFormat = 'png' | 'jpg' | 'jpeg' | 'webp'

// 转换状态
export type ConversionStatus = 'idle' | 'uploading' | 'processing' | 'completed' | 'error'

// 文件信息
export interface FileInfo {
  name: string
  size: number
  type: FileType
  file: File
}

// 转换结果
export interface ConversionResult {
  id: string
  success: boolean
  markdown?: string
  metadata?: BlockMetadata[]  // 新增：元数据
  error?: string
  file?: File  // 新增：原始文件对象
  fileUrl?: string  // 新增：文件URL（用于显示）
  startPage?: number  // 新增：转换的起始页
  endPage?: number    // 新增：转换的结束页
  meta: {
    filename: string
    type: FileType
    pages?: number
    duration?: number
    timestamp: number
  }
}

// 块元数据（用于前端高亮匹配）
export interface BlockMetadata {
  block_id: string          // 唯一ID，格式: p{page}_b{index}
  page: number              // 页码（从1开始）
  label: string             // 标签类型：title, sub_title, text, list, table, image, header, footer 等
  bbox: [number, number, number, number]  // 边界框坐标 [x1, y1, x2, y2]
  text: string              // 块的文本内容
  md_index: number          // 在最终 Markdown 中的索引位置（用于前端定位）
  md_line_number: number    // 在 Markdown 中的行号（从1开始）
}

// 转换进度
export interface ConversionProgress {
  status: ConversionStatus
  currentPage?: number
  totalPages?: number
  message: string
}

// API 响应
export interface ConvertApiResponse {
  success: boolean
  markdown?: string
  metadata?: BlockMetadata[]  // 新增：元数据 JSON
  error?: string
  meta: {
    filename: string
    type: string
    pages?: number
  }
}

// Health 响应
export interface HealthResponse {
  status: string
  hasApiKey: boolean
  version: string
}
