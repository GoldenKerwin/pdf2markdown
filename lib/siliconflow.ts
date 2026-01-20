/**
 * 硅基流动 DeepSeek-OCR 调用模块
 *
 * 注意：API 路径和参数格式可能根据硅基流动官方文档调整
 * 如果接口有变动，请修改本文件中的配置
 */

interface OcrOptions {
  maxRetries?: number
  timeout?: number
  fileType?: 'pdf' | 'image'
}

interface OcrResult {
  success: boolean
  markdown?: string
  error?: string
}

/**
 * 从环境变量读取配置
 */
const CONFIG = {
  apiBase: process.env.SILICONFLOW_API_BASE || 'https://api.siliconflow.cn/v1',
  apiKey: process.env.SILICONFLOW_API_KEY || '',
  model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-OCR',
  maxRetries: 2,
  timeout: 60000, // 60秒
}

/**
 * 检查 API Key 是否配置
 */
export function hasApiKey(): boolean {
  return !!CONFIG.apiKey && CONFIG.apiKey.length > 0
}

/**
 * 调用硅基流动 DeepSeek-OCR API
 *
 * @param fileBase64 - 文件的 base64 编码（不含 data 前缀）
 * @param prompt - OCR 提示词，默认为文档转 Markdown
 * @param options - 可选配置（包含文件类型）
 */
export async function callDeepSeekOCR(
  fileBase64: string,
  prompt: string = '<image>\n<|grounding|>Convert the document to markdown.',
  options: OcrOptions = {}
): Promise<OcrResult> {
  const maxRetries = options.maxRetries ?? CONFIG.maxRetries
  const timeout = options.timeout ?? CONFIG.timeout
  const fileType = options.fileType ?? 'image'

  // 检查 API Key
  if (!CONFIG.apiKey) {
    return {
      success: false,
      error: '未配置 SILICONFLOW_API_KEY 环境变量',
    }
  }

  // 根据文件类型构建 data URI
  const dataUri = fileType === 'pdf'
    ? `data:application/pdf;base64,${fileBase64}`
    : `data:image/png;base64,${fileBase64}`

  // 构建请求数据
  const requestData = {
    model: CONFIG.model,
    messages: [
      {
        role: 'system',
        content: '你是一个专业的文档识别助手，擅长将文档内容转换为格式化的 Markdown。',
      },
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: {
              url: dataUri,
            },
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
      },
    ],
    temperature: 0.3, // 降低温度以获得更确定性的输出
    max_tokens: 8000, // 最大只有8k 
    stream: false,
  }

  let lastError: Error | null = null

  // 重试机制
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(`${CONFIG.apiBase}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${CONFIG.apiKey}`,
        },
        body: JSON.stringify(requestData),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      // 检查响应状态
      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`API 请求失败: ${response.status} ${response.statusText} - ${errorText}`)
      }

      // 解析响应
      const data = await response.json()

      // 检查返回数据格式
      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('API 返回数据格式不正确')
      }

      const content = data.choices[0].message.content

      if (!content || content.trim().length === 0) {
        return {
          success: false,
          error: 'OCR 返回内容为空，请确保上传的文件清晰可见',
        }
      }

      return {
        success: true,
        markdown: content.trim(),
      }
    } catch (error) {
      lastError = error as Error

      // 如果是最后一次尝试，直接返回错误
      if (attempt === maxRetries) {
        console.error(`OCR 调用失败（第 ${attempt + 1} 次尝试）:`, error)
        break
      }

      // 等待一段时间后重试（指数退避）
      const waitTime = Math.pow(2, attempt) * 1000
      console.log(`第 ${attempt + 1} 次尝试失败，${waitTime}ms 后重试...`)
      await new Promise((resolve) => setTimeout(resolve, waitTime))
    }
  }

  return {
    success: false,
    error: `OCR 调用失败: ${lastError?.message || '未知错误'}`,
  }
}

/**
 * 调用图片转 Markdown（保持向后兼容）
 */
export async function convertImageToMarkdown(
  imageBase64: string
): Promise<OcrResult> {
  return await callDeepSeekOCR(imageBase64, '<image>\n<|grounding|>Convert the document to markdown.', { fileType: 'image' })
}

/**
 * 通用 OCR 识别
 */
export async function ocrImage(
  imageBase64: string,
  prompt: string = '<image>\n<|grounding|>OCR this image.'
): Promise<OcrResult> {
  return await callDeepSeekOCR(imageBase64, prompt, { fileType: 'image' })
}
