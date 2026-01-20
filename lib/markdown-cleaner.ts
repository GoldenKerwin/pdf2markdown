/**
 * Markdown 清理工具
 * 移除 DeepSeek-OCR 的内部标记，使输出更干净
 * 支持 HTML 表格转换为 Markdown 表格
 */

/**
 * HTML 表格单元格
 */
interface TableCell {
  content: string
  colspan: number
  rowspan: number
  isHeader: boolean
}

/**
 * HTML 表格行
 */
interface TableRow {
  cells: TableCell[]
}

/**
 * 解析 HTML 表格并转换为 Markdown 表格
 * 支持 <table>, <tr>, <td>, <th>, colspan, rowspan
 */
export function convertHtmlTablesToMarkdown(html: string): string {
  if (!html) return ''

  // 检测是否包含 HTML 表格标签
  if (!/<table|<td|<th|<tr/i.test(html)) {
    return html
  }

  // 修复常见的 HTML 格式问题（如 </td> 连在文本前面，tdcolspan 缺少空格）
  let fixedHtml = html
    .replace(/\/td><td>/g, '</td> <td>')      // 确保标签间有空格
    .replace(/<\/td><\/tr>/g, '</td> </tr>')    // 确保标签间有空格
    .replace(/<\/tr><tr>/g, '</tr> <tr>')      // 确保标签间有空格
    .replace(/<tdcolspan/g, '<td colspan')    // 修复 tdcolspan 为 td colspan
    .replace(/<tdrowspan/g, '<td rowspan')    // 修复 tdrowspan 为 td rowspan

  // 提取所有表格
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi
  const tables: Array<{ fullMatch: string; content: string; startIndex: number }> = []

  let match
  while ((match = tableRegex.exec(fixedHtml)) !== null) {
    tables.push({
      fullMatch: match[0],
      content: match[1],
      startIndex: match.index
    })
  }

  if (tables.length === 0) {
    return html
  }

  // 转换每个表格
  let result = fixedHtml
  let offset = 0

  for (const table of tables) {
    const markdownTable = parseAndConvertTable(table.content)

    // 替换原 HTML 表格为 Markdown 表格
    const before = result.substring(0, table.startIndex + offset)
    const after = result.substring(table.startIndex + offset + table.fullMatch.length)
    result = before + markdownTable + after
    offset += markdownTable.length - table.fullMatch.length
  }

  return result
}

/**
 * 解析单个 HTML 表格内容并转换为 Markdown
 */
function parseAndConvertTable(tableContent: string): string {
  // 提取所有行
  const rows: TableRow[] = []

  // 匹配 <tr>...</tr> 标签
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let trMatch

  while ((trMatch = trRegex.exec(tableContent)) !== null) {
    const rowContent = trMatch[1]
    const row: TableRow = { cells: [] }

    // 匹配 <td>...</td> 或 <th>...</th> 标签
    const cellRegex = /<(t[dh])([^>]*)>([\s\S]*?)<\/t[dh]>/gi
    let cellMatch

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const cellType = cellMatch[1] // td or th
      const attributes = cellMatch[2] || ''
      const cellContent = cellMatch[3]

      // 解析 colspan
      const colspanMatch = attributes.match(/colspan\s*=\s*["']?(\d+)["']?/i)
      const colspan = colspanMatch ? parseInt(colspanMatch[1], 10) : 1

      // 解析 rowspan
      const rowspanMatch = attributes.match(/rowspan\s*=\s*["']?(\d+)["']?/i)
      const rowspan = rowspanMatch ? parseInt(rowspanMatch[1], 10) : 1

      row.cells.push({
        content: cellContent.trim(),
        colspan,
        rowspan,
        isHeader: cellType === 'th' || (cells => {
          // 简单的启发式：如果这是第一行，可能是表头
          return rows.length === 0
        })()
      })
    }

    if (row.cells.length > 0) {
      rows.push(row)
    }
  }

  if (rows.length === 0) {
    return ''
  }

  // 转换为 Markdown 表格
  return convertRowsToMarkdownTable(rows)
}

/**
 * 将解析后的行数组转换为 Markdown 表格
 */
function convertRowsToMarkdownTable(rows: TableRow[]): string {
  if (rows.length === 0) return ''

  // 处理 colspan 和 rowspan，创建虚拟单元格网格
  const grid: (TableCell | null)[][] = []

  for (const row of rows) {
    const gridRow: (TableCell | null)[] = []
    let colIndex = 0

    for (const cell of row.cells) {
      // 跳过被 rowspan 占据的位置
      while (gridRow[colIndex] !== null && gridRow[colIndex] !== undefined) {
        colIndex++
      }

      // 放置单元格
      gridRow[colIndex] = cell

      // 标记 colspan 占据的位置
      for (let i = 1; i < cell.colspan; i++) {
        gridRow[colIndex + i] = null // 标记为被占位
      }

      colIndex += cell.colspan
    }

    grid.push(gridRow)
  }

  // 处理 rowspan（向上填充）
  for (let r = 1; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c]

      if (cell && cell.rowspan > 1) {
        // 向上几行，标记这些位置被当前单元格占据
        for (let i = 1; i < cell.rowspan; i++) {
          const prevRowIndex = r - i
          if (prevRowIndex >= 0 && grid[prevRowIndex]) {
            // 确保之前的行有足够的列
            while (grid[prevRowIndex].length <= c) {
              grid[prevRowIndex].push(null)
            }
            grid[prevRowIndex][c] = null // 标记为被 rowspan 占据
          }
        }
      }
    }
  }

  // 计算最大列数
  const maxCols = Math.max(...grid.map(r => r.length))

  // 确定哪些行是表头
  // 策略：第一行或包含 <th> 的行
  const headerRowIndex = grid.length > 0 && grid[0].some(cell => cell && cell.isHeader) ? 0 : -1

  // 构建 Markdown 表格
  const lines: string[] = []

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r]
    const cells: string[] = []

    for (let c = 0; c < maxCols; c++) {
      const cell = c < row.length ? row[c] : null

      if (cell === null) {
        // 被 colspan 或 rowspan 占据的位置，添加空单元格
        cells.push('')
      } else {
        // 清理单元格内容（移除 HTML 标签）
        let content = cell.content
          .replace(/<[^>]+>/g, '') // 移除所有 HTML 标签
          .replace(/[ \t]+/g, ' ')  // 只合并空格和制表符，保留换行符
          .trim()

        // 如果内容为空，使用空格
        if (content.length === 0) {
          content = ' '
        }

        // 转义 Markdown 特殊字符
        content = content
          .replace(/\|/g, '\\\\|') // 转义管道符

        cells.push(content)
      }
    }

    // 添加行到表格
    lines.push('| ' + cells.join(' | ') + ' |')

    // 在表头后添加分隔线
    if (r === headerRowIndex) {
      const separators = cells.map(() => '---')
      lines.push('| ' + separators.join(' | ') + ' |')
    }
  }

  return lines.join('\n')
}

/**
 * 清理 Markdown 中的特殊标记
 * 移除 <|ref|>, <|det|>, <|grounding|> 等内部标记
 * 并将 HTML 表格转换为 Markdown 表格
 */
export function cleanMarkdown(markdown: string): string {
  if (!markdown) return ''

  let cleaned = markdown

  // 首先移除所有 label[[...]] 格式的标签
  // 使用 \b 确保标签名边界，防止匹配到部分单词
  cleaned = cleaned.replace(/\b\w+\[\[\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\]\]/g, '')

  // 然后转换 HTML 表格为 Markdown 表格
  cleaned = convertHtmlTablesToMarkdown(cleaned)

  // 然后移除其他 HTML 标签（可能有残留）
  cleaned = cleaned.replace(/<[^>]+>/g, '')

  // 移除 <|ref|>text</ref|> 标记（引用文本）
  // 示例：<|ref|>Hongyuan Tao<|/ref|>
  cleaned = cleaned.replace(/<\|ref\|>[^<]*<\/ref\|>/gi, '')

  // 移除 <|ref|>image</ref|> 标记（图像引用）
  cleaned = cleaned.replace(/<\|ref\|>image<\/ref\|>/gi, '')

  // 移除 <|ref|>image_caption</ref|> 标记（图像标题）
  cleaned = cleaned.replace(/<\|ref\|>image_caption<\/ref\|>/gi, '')

  // 移除 <|ref|>sub_title</ref|> 标记（副标题）
  cleaned = cleaned.replace(/<\|ref\|>sub_title<\/ref\|>/gi, '')

  // 移除其他 <|ref|>xxx</ref|> 标记
  cleaned = cleaned.replace(/<\|ref\|>[a-z_]+<\/ref\|>/gi, '')

  // 移除 <|det|>...</det|> 标记（检测框，跨行）
  // 示例：<|det|>[[186, 165, 816, 212]]<|/det|>
  cleaned = cleaned.replace(/<\|det\>[\s\S]*?<\/det\|>/gi, '')

  // 移除 <|det|> 自闭合标记
  cleaned = cleaned.replace(/<\|det\|>/gi, '')

  // 移除 <|grounding|> 标记（定位提示词）
  cleaned = cleaned.replace(/<\|grounding\|>/gi, '')

  // 移除所有 <|xxx|> 格式的标记
  cleaned = cleaned.replace(/<\|[^|]+\|>/gi, '')

  // 清理多余的空行（超过 2 个连续换行符合并为 2 个）
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n')

  // 清理行首行尾空格（只处理空格和制表符，保留换行符）
  cleaned = cleaned.replace(/^[ \t]+|[ \t]+$/gm, '')

  // 清理多余的连续空格（只处理行内空格，保留换行符）
  cleaned = cleaned.replace(/([^\n])[ \t]{2,}/g, '$1 ')

  return cleaned.trim()
}

/**
 * 高级清理：保留有用信息，移除所有干扰标记
 */
export function deepCleanMarkdown(markdown: string): string {
  if (!markdown) return ''

  let cleaned = markdown

  // 先进行基础清理
  cleaned = cleanMarkdown(cleaned)

  // 移除图片标记中的特殊符号
  cleaned = cleaned.replace(/!\[([^\]]*)\]\([^)]*\)/g, (match, alt, url) => {
    // 清理 alt 和 url 中的特殊标记
    const cleanAlt = alt.replace(/<\|[^|]+\|>/g, '').trim()
    const cleanUrl = url.replace(/<\|[^|]+\|>/g, '').trim()
    return `![${cleanAlt}](${cleanUrl})`
  })

  // 清理链接中的特殊标记
  cleaned = cleaned.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
    const cleanText = text.replace(/<\|[^|]+\|>/g, '').trim()
    const cleanUrl = url.replace(/<\|[^|]+\|>/g, '').trim()
    return `[${cleanText}](${cleanUrl})`
  })

  return cleaned.trim()
}

/**
 * 统计清理前后的差异（用于调试）
 */
export function getCleaningStats(original: string, cleaned: string): {
  originalLength: number
  cleanedLength: number
  removedChars: number
  removedPercentage: number
} {
  const originalLength = original.length
  const cleanedLength = cleaned.length
  const removedChars = originalLength - cleanedLength
  const removedPercentage = originalLength > 0 ? (removedChars / originalLength) * 100 : 0

  return {
    originalLength,
    cleanedLength,
    removedChars,
    removedPercentage: parseFloat(removedPercentage.toFixed(2)),
  }
}
