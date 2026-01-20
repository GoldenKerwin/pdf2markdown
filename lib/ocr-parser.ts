/**
 * DeepSeek-OCR 高级标签解析器
 *
 * 功能说明：
 * 1. 解析 OCR 输出中的所有标签（title, sub_title, text, list, table, image, header/footer 等）
 * 2. 提取每个块的 bbox 坐标信息
 * 3. 生成纯净的 Markdown 文档（不含任何 raw 标签）
 * 4. 生成对应的 JSON 元数据（用于前端高亮匹配）
 *
 * 标签语义与 Markdown 映射规则：
 * - title[[x1, y1, x2, y2]]text          → # text
 * - sub_title[[x1, y1, x2, y2]]text     → ## text
 * - text[[x1, y1, x2, y2]]text          → 纯文本段落
 * - list[[x1, y1, x2, y2]]text          → - text
 * - image[[x1, y1, x2, y2]]text         → ![](image)
 * - image_caption[[x1, y1, x2, y2]]text → 图片说明
 * - header[[x1, y1, x2, y2]]text        → 引用文字（可选）
 * - footer[[x1, y1, x2, y2]]text        → 引用文字（可选）
 */

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 解析后的单个块信息
 */
export interface ParsedBlock {
  block_id: string          // 唯一ID，格式: p{page}_b{index}
  page: number              // 页码（从1开始）
  label: string             // 标签类型：title, sub_title, text, list, table, image, header, footer 等
  bbox: [number, number, number, number]  // 边界框坐标 [x1, y1, x2, y2]
  text: string              // 块的文本内容
  md_index: number          // 在最终 Markdown 中的索引位置（用于前端定位）
  md_line_number: number    // 在 Markdown 中的行号（从1开始）
}

/**
 * 解析后的文档
 */
export interface ParsedDocument {
  markdown: string          // 纯净的 Markdown 文档（不含任何标签）
  metadata: ParsedBlock[]   // 元数据数组，与 Markdown 一一对应
}

/**
 * 单个解析出的标签
 */
interface ParsedLabel {
  fullMatch: string         // 完整的标签字符串（如 "text[[1,2,3,4]]"）
  label: string             // 标签名称（如 "text"）
  bbox: [number, number, number, number]  // 坐标 [x1, y1, x2, y2]
  endIndex: number          // 在原字符串中的结束位置
}

// ============================================================================
// 标签配置
// ============================================================================

/**
 * 标签类型定义及其 Markdown 映射规则
 */
const LABEL_DEFINITIONS: Record<string, {
  markdownPrefix: string
  markdownSuffix?: string
  isInline?: boolean        // 是否为内联元素（不单独成行）
  skipInOutput?: boolean    // 是否在输出中跳过（如 header/footer 可选）
  level?: number            // 标题级别
}> = {
  // 标题类
  'title': {
    markdownPrefix: '# ',
    level: 1
  },
  'sub_title': {
    markdownPrefix: '## ',
    level: 2
  },
  'subtitle': {
    markdownPrefix: '## ',
    level: 2
  },
  'section': {
    markdownPrefix: '### ',
    level: 3
  },
  'subsection': {
    markdownPrefix: '#### ',
    level: 4
  },

  // 内容类
  'text': {
    markdownPrefix: ''
  },
  'paragraph': {
    markdownPrefix: ''
  },

  // 列表类
  'list': {
    markdownPrefix: '- '
  },
  'list_item': {
    markdownPrefix: '- '
  },
  'enumerated_list': {
    markdownPrefix: '1. '
  },
  'bullet_list': {
    markdownPrefix: '- '
  },

  // 表格类
  'table': {
    markdownPrefix: ''
  },
  'table_caption': {
    markdownPrefix: '**Table:** '
  },
  'table_header': {
    markdownPrefix: ''
  },
  'table_row': {
    markdownPrefix: ''
  },

  // 图片类
  'image': {
    markdownPrefix: '',
    isInline: true
  },
  'image_caption': {
    markdownPrefix: ''
  },
  'figure': {
    markdownPrefix: '',
    isInline: true
  },
  'figure_caption': {
    markdownPrefix: ''
  },

  // 页眉页脚（可选显示）
  'header': {
    markdownPrefix: '',
    skipInOutput: false
  },
  'footer': {
    markdownPrefix: '',
    skipInOutput: false
  },

  // 其他
  'caption': {
    markdownPrefix: ''
  },
  'note': {
    markdownPrefix: '> '
  }
}

// ============================================================================
// 标签解析器
// ============================================================================

/**
 * 从文本行中提取所有标签
 *
 * 支持的标签格式：
 * - label[[x1, y1, x2, y2]]
 * - label[[x1,y1,x2,y2]]
 *
 * @param line - 原始文本行
 * @returns 标签数组，按出现顺序排序
 */
function extractLabelsFromLine(line: string): ParsedLabel[] {
  const labels: ParsedLabel[] = []

  // 正则表达式：匹配 label[[x1, y1, x2, y2]] 或 label[[x1,y1,x2,y2]]
  // 使用全局匹配找出所有标签
  // 使用 \b 确保标签名边界，防止匹配到部分单词
  const regex = /(\w+)\[\[(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]\]/g

  let match
  while ((match = regex.exec(line)) !== null) {
    const label = match[1].toLowerCase()
    const x1 = parseInt(match[2], 10)
    const y1 = parseInt(match[3], 10)
    const x2 = parseInt(match[4], 10)
    const y2 = parseInt(match[5], 10)

    labels.push({
      fullMatch: match[0],
      label: label,
      bbox: [x1, y1, x2, y2] as [number, number, number, number],
      endIndex: match.index + match[0].length
    })
  }

  return labels
}

/**
 * 移除文本中的所有标签
 *
 * @param text - 原始文本
 * @returns 移除标签后的纯文本
 */
function removeAllLabels(text: string): string {
  // 移除所有 label[[...]] 格式的标签
  // 使用 \b 确保标签名边界，防止匹配到部分单词
  return text.replace(/\b\w+\[\[\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\]\]/g, '')
}

/**
 * 将标签转换为 Markdown 行
 *
 * @param label - 标签类型
 * @param text - 文本内容
 * @returns Markdown 文本
 */
function labelToMarkdown(label: string, text: string): string {
  const def = LABEL_DEFINITIONS[label]

  if (!def) {
    // 保留原始文本中的换行结构
    return text.trim()
  }

  const trimmed = text.trim()

  if (!trimmed) {
    return ''
  }

  // 对于段落类型，保留文本中的内部换行（使用两个空格+换行表示软换行）
  // 对于其他类型，直接添加前缀
  if (def.markdownSuffix) {
    return `${def.markdownPrefix}${trimmed}${def.markdownSuffix}`
  }

  return `${def.markdownPrefix}${trimmed}`
}

/**
 * 判断块是否应该在输出中显示
 */
function shouldIncludeBlock(label: string): boolean {
  const def = LABEL_DEFINITIONS[label]
  if (!def) return true
  return def.skipInOutput !== true
}

// ============================================================================
// 主解析函数
// ============================================================================

/**
 * 解析 DeepSeek-OCR 输出，生成纯净 Markdown 和元数据
 *
 * @param ocrText - OCR 原始输出文本
 * @param pageNumber - 页码（从1开始）
 * @returns 解析后的文档（Markdown + 元数据）
 */
export function parseDeepSeekOCR(ocrText: string, pageNumber: number): ParsedDocument {
  if (!ocrText || ocrText.trim().length === 0) {
    return {
      markdown: '',
      metadata: []
    }
  }

  // 规范化换行符：统一使用 \n（处理 \r\n 和 \r）
  let normalizedText = ocrText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // 按行分割文本
  const lines = normalizedText.split('\n')
  const rawBlocks: Array<{
    label: string
    bbox: [number, number, number, number] | null
    text: string
  }> = []

  // 解析每一行
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line || line.trim().length === 0) {
      continue
    }

    // 提取所有标签
    const labels = extractLabelsFromLine(line)

    if (labels.length === 0) {
      // 没有标签，当作纯文本
      rawBlocks.push({
        label: 'text',
        bbox: null,
        text: line.trim()
      })
    } else {
      // 有标签，需要提取每个标签对应的文本
      let cleanText = line

      // 移除所有标签，获取纯文本
      for (const labelInfo of labels) {
        cleanText = cleanText.replace(labelInfo.fullMatch, '')
      }

      // 清理后的文本可能包含标签之间的分隔符
      cleanText = cleanText.trim()

      // 为每个标签创建一个块
      // 假设：每个标签对应一个文本块
      // 如果多个标签连续出现，文本可能是共用的，或者分别对应不同的部分

      if (labels.length === 1) {
        // 单个标签，文本就是 cleanText
        rawBlocks.push({
          label: labels[0].label,
          bbox: labels[0].bbox,
          text: cleanText
        })
      } else {
        // 多个标签
        // 策略：为每个标签创建一个块，文本都使用 cleanText
        // 这样可以保留所有的 bbox 信息

        for (const labelInfo of labels) {
          rawBlocks.push({
            label: labelInfo.label,
            bbox: labelInfo.bbox,
            text: cleanText  // 所有标签共享相同的文本
          })
        }
      }
    }
  }

  // 合并相邻的相同类型、相同文本的块（去重）
  const mergedBlocks: typeof rawBlocks = []
  const seen = new Set<string>()

  for (const block of rawBlocks) {
    // 创建唯一标识
    const key = `${block.label}:${block.text}:${block.bbox?.join(',')}`

    if (!seen.has(key)) {
      seen.add(key)
      mergedBlocks.push(block)
    }
  }

  // 按 bbox 坐标排序（从上到下、从左到右）
  const sortedBlocks: typeof mergedBlocks = []

  // 分离有 bbox 和无 bbox 的块
  const withBbox = mergedBlocks.filter(b => b.bbox !== null && b.bbox !== undefined)
  const withoutBbox = mergedBlocks.filter(b => b.bbox === null || b.bbox === undefined)

  // 对有 bbox 的块进行排序
  const sortedWithBbox = withBbox.sort((a, b) => {
    if (!a.bbox || !b.bbox) return 0
    const y1Diff = a.bbox[1] - b.bbox[1]
    if (Math.abs(y1Diff) > 10) return y1Diff
    return a.bbox[0] - b.bbox[0]
  })

  // 合并：先放有 bbox（已排序），再放无 bbox（保持原顺序）
  sortedBlocks.push(...sortedWithBbox)
  sortedBlocks.push(...withoutBbox)

  // 生成 Markdown 和元数据
  const markdownLines: string[] = []
  const metadata: ParsedBlock[] = []
  let mdIndex = 0

  for (let i = 0; i < sortedBlocks.length; i++) {
    const block = sortedBlocks[i]

    // 检查是否应该包含此块
    if (!shouldIncludeBlock(block.label)) {
      continue
    }

    // 生成 Markdown 行
    const markdownLine = labelToMarkdown(block.label, block.text)

    // 跳过空行
    if (!markdownLine || markdownLine.length === 0) {
      continue
    }

    // 添加到 Markdown
    markdownLines.push(markdownLine)

    // 生成唯一 block_id
    const blockId = `p${pageNumber}_b${i}`

    // 创建元数据条目
    const meta: ParsedBlock = {
      block_id: blockId,
      page: pageNumber,
      label: block.label,
      bbox: block.bbox || [0, 0, 0, 0],
      text: block.text.trim(),
      md_index: mdIndex,
      md_line_number: markdownLines.length
    }

    metadata.push(meta)
    mdIndex++
  }

  // 合并为最终 Markdown
  let markdown = markdownLines.join('\n\n')

  // 再次清理，确保没有残留标签
  markdown = cleanupSpecialTags(markdown)

  return {
    markdown: markdown.trim(),
    metadata
  }
}

/**
 * 清理 Markdown 中的所有特殊标签
 * 移除 <|xxx|> 格式的标记和 label[[...]] 格式的标签
 * 转换 HTML 表格为 Markdown 表格
 */
function cleanupSpecialTags(markdown: string): string {
  if (!markdown) return ''

  let cleaned = markdown

  // 首先转换 HTML 表格为 Markdown 表格
  // 处理常见格式问题
  cleaned = cleaned
    .replace(/\/td><td>/g, '</td> <td>')
    .replace(/<\/td><\/tr>/g, '</td> </tr>')
    .replace(/<\/tr><tr>/g, '</tr> <tr>')
    .replace(/<tdcolspan/g, '<td colspan')
    .replace(/<tdrowspan/g, '<td rowspan')

  // 提取并转换表格
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi
  const tables: Array<{ fullMatch: string; content: string; startIndex: number }> = []

  let match
  while ((match = tableRegex.exec(cleaned)) !== null) {
    tables.push({
      fullMatch: match[0],
      content: match[1],
      startIndex: match.index
    })
  }

  if (tables.length > 0) {
    let result = cleaned
    let offset = 0

    for (const table of tables) {
      const mdTable = convertHtmlTableToMarkdownInline(table.content)

      const before = result.substring(0, table.startIndex + offset)
      const after = result.substring(table.startIndex + offset + table.fullMatch.length)
      result = before + mdTable + after
      offset += mdTable.length - table.fullMatch.length
    }

    cleaned = result
  }

  // 移除所有 label[[...]] 格式的标签（确保彻底清理）
  // 使用 \b 确保标签名边界，防止匹配到部分单词
  cleaned = cleaned.replace(/\b\w+\[\[\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\]\]/g, '')

  // 移除 <|ref|>...</ref|> 标记
  cleaned = cleaned.replace(/<\|ref\|>[^<]*<\/ref\|>/gi, '')

  // 移除 <|det|>...</det|> 标记
  cleaned = cleaned.replace(/<\|det\|>[\s\S]*?<\/det\|>/gi, '')

  // 移除 <|grounding|> 标记
  cleaned = cleaned.replace(/<\|grounding\|>/gi, '')

  // 移除所有 <|xxx|> 格式的标记
  cleaned = cleaned.replace(/<\|[^|]+\|>/gi, '')

  // 移除其他残留的 HTML 标签
  cleaned = cleaned.replace(/<[^>]+>/g, '')

  // 清理多余空行
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n')

  return cleaned.trim()
}

/**
 * 内联的 HTML 表格转换函数
 */
function convertHtmlTableToMarkdownInline(tableContent: string): string {
  const rows: string[][] = []

  // 提取所有行
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let trMatch

  while ((trMatch = trRegex.exec(tableContent)) !== null) {
    const rowContent = trMatch[1]
    const cells: string[] = []

    // 匹配所有单元格
    const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi
    let cellMatch

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      let content = cellMatch[1]

      // 解析 colspan
      const attributes = cellMatch[0]
      const colspanMatch = attributes.match(/colspan\s*=\s*["']?(\d+)["']?/i)
      const colspan = colspanMatch ? parseInt(colspanMatch[1], 10) : 1

      // 添加单元格内容（复制 colspan-1 次以处理跨列）
      // 注意：不要用 /\s+/g 替换所有空白，只替换水平空白
      const cleanContent = content
        .replace(/<[^>]+>/g, '')
        .replace(/\|/g, '\\\\|')
        .replace(/[ \t]+/g, ' ')  // 只替换空格和制表符，保留换行符
        .trim()

      for (let i = 0; i < colspan; i++) {
        cells.push(i === 0 ? cleanContent : '')
      }
    }

    if (cells.length > 0) {
      rows.push(cells)
    }
  }

  if (rows.length === 0) {
    return ''
  }

  // 构建 Markdown 表格
  const lines: string[] = []

  for (let r = 0; r < rows.length; r++) {
    lines.push('| ' + rows[r].join(' | ') + ' |')

    // 第一行后添加分隔线
    if (r === 0) {
      const separators = rows[r].map(() => '---')
      lines.push('| ' + separators.join(' | ') + ' |')
    }
  }

  return lines.join('\n')
}

// ============================================================================
// 导出的清理函数（向后兼容）
// ============================================================================

/**
 * 清理 Markdown 中的所有特殊标签（最终输出）
 * 这是一个便捷函数，用于向后兼容
 */
export function cleanMarkdown(markdown: string): string {
  return cleanupSpecialTags(markdown)
}

// ============================================================================
// 多页文档聚合
// ============================================================================

/**
 * 多页文档聚合接口
 */
export interface AggregatedDocument {
  markdown: string            // 完整的 Markdown 文档
  metadata: ParsedBlock[]     // 聚合后的元数据（包含所有页面）
  totalPages: number          // 总页数
}

/**
 * 聚合多页文档
 *
 * @param pages - 每页的解析结果数组
 * @returns 聚合后的文档
 */
export function aggregatePages(pages: ParsedDocument[]): AggregatedDocument {
  if (!pages || pages.length === 0) {
    return {
      markdown: '',
      metadata: [],
      totalPages: 0
    }
  }

  const allMarkdown: string[] = []
  const allMetadata: ParsedBlock[] = []
  let mdIndex = 0
  let currentLineNumber = 1  // 当前累计的行号

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]

    // 获取当前页面的行数（用于计算下一页的起始行号）
    const pageLineCount = page.markdown ? page.markdown.split('\n').length : 0

    // 添加 Markdown 内容（页与页之间用空行分隔）
    if (page.markdown && page.markdown.length > 0) {
      if (allMarkdown.length > 0) {
        allMarkdown.push('')  // 添加空行分隔
        currentLineNumber++  // 空行也占一行号
      }
      allMarkdown.push(page.markdown)
    }

    // 重新计算 md_index（确保全局唯一）和 md_line_number
    const adjustedMetadata = page.metadata.map(meta => {
      const adjustedMeta = {
        ...meta,
        md_index: mdIndex++,
        md_line_number: meta.md_line_number + currentLineNumber - 1  // 调整为全局行号
      }
      return adjustedMeta
    })

    allMetadata.push(...adjustedMetadata)

    // 更新下一页的起始行号
    currentLineNumber += pageLineCount
  }

  return {
    markdown: allMarkdown.join('\n'),
    metadata: allMetadata,
    totalPages: pages.length
  }
}
