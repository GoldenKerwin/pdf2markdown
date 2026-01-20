<div align="center">

# PDF2Markdown

<div align="left">

[![TypeScript](https://img.shields.io/badge/TypeScript-5.1.6-blue)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14.2.3-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18.2.0-cyan)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.3.2-38bdf8)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

**智能文档转换工具** | 将 PDF、Word、图片转换为结构化 Markdown

[功能特性](#-功能特性) · [快速开始](#-快速开始) · [使用指南](#-使用指南) · [API 文档](#-api-文档) · [部署](#-部署)

</div>

---

## 简介

PDF2Markdown 是一个全栈 Web 应用，支持将多种格式的文档转换为结构化的 Markdown。基于硅基流动 DeepSeek-OCR 模型，提供高精度的文字识别和格式保留能力。

### 核心亮点

- **多格式支持** | PDF、Word (.docx)、图片（PNG/JPG/JPEG/WEBP）
- **高精度 OCR** | DeepSeek-OCR 智能识别，保留文档结构
- **实时预览** | Markdown 渲染预览 + 源码编辑双模式
- **对照视图** | 左侧 Markdown 预览，右侧原文件显示，支持双向高亮联动
- **页码选择** | 支持指定 PDF 页面范围进行转换
- **转换历史** | 本地保存最近 10 次转换记录
- **Apple 风格** | 精致的暗黑主题设计，流畅的动画效果

---

## 功能特性

### 文件转换
| 格式 | 支持情况 | 说明 |
|------|----------|------|
| PDF | ✅ | 支持多页 PDF，可指定页面范围 |
| Word (.docx) | ✅ | 保留标题、列表、图片等格式 |
| PNG/JPG/JPEG/WEBP | ✅ | OCR 识别图片中的文字 |

### 交互功能
- **拖拽上传** | 支持拖拽文件到上传区域
- **进度显示** | 实时显示转换进度和当前页码
- **预览/源码切换** | 一键切换渲染预览和源码编辑模式
- **一键复制** | 复制转换结果到剪贴板
- **文件下载** | 下载为 .md 文件
- **元数据导出** | 下载 JSON 格式的块元数据

### 对照视图（高级模式）
- **双向高亮** | 悬停/点击任一侧内容，两侧同步高亮对应块
- **滚动定位** | 点击内容自动滚动到对应位置
- **独立滚动** | 左右面板独立滚动，互不影响
- **视图切换** | 支持单栏/双栏/对照三种视图模式

---

## 快速开始

### 环境要求

- Node.js >= 18.0.0
- npm / yarn / pnpm

### 安装

```bash
# 克隆项目
git clone https://github.com/GoldenKerwin/pdf2markdown.git
cd pdf2markdown

# 安装依赖
npm install

# 或使用 legacy-peer-deps 解决依赖问题
npm install --legacy-peer-deps
```

### 配置

创建 `.env.local` 文件并配置 API Key：

```bash
# 硅基流动 API Key（必填）
SILICONFLOW_API_KEY=your_api_key_here

# API 配置（可选）
SILICONFLOW_API_BASE=https://api.siliconflow.cn/v1
SILICONFLOW_MODEL=deepseek-ai/DeepSeek-OCR

# 文件限制（可选）
MAX_FILE_SIZE=30
MAX_CONCURRENT_PAGES=2
```

获取 API Key：
1. 访问 [硅基流动官网](https://siliconflow.cn/)
2. 注册账号并获取 API Key

### 启动

```bash
# 开发模式
npm run dev

# 生产构建
npm run build
npm start
```

访问 http://localhost:3000 查看应用。

---

## 使用指南

### PDF 转换

1. 上传 PDF 文件（拖拽或点击上传区域）
2. 选择要转换的页面范围（可选）
3. 点击"开始转换"按钮
4. 等待转换完成，支持实时进度显示
5. 在对照视图中查看转换结果

### Word 转换

1. 上传 .docx 格式的 Word 文档
2. 点击"开始转换"
3. 自动保留标题、列表、图片等格式
4. 在源码模式中手动调整

### 图片 OCR

1. 上传 PNG/JPG/JPEG/WEBP 格式的图片
2. 点击"开始转换"
3. DeepSeek-OCR 自动识别文字
4. 查看并编辑转换结果

### 对照视图使用

| 操作 | 效果 |
|------|------|
| 悬停内容 | 两侧同步高亮对应块 |
| 点击内容 | 锁定选中状态并滚动到对应位置 |
| 按 ESC 键 | 取消选中状态 |
| 切换视图 | 在单栏/双栏/对照模式间切换 |

---

## 项目结构

```
pdf2markdown/
├── app/                          # Next.js App Router
│   ├── api/                      # API 路由
│   │   ├── convert/              # 文件转换接口
│   │   ├── pdf/                  # PDF 页数查询接口
│   │   └── health/               # 健康检查接口
│   ├── globals.css               # 全局样式
│   ├── layout.tsx                # 根布局
│   └── page.tsx                  # 主页面
├── components/                   # React 组件
│   ├── ui/                       # 基础 UI 组件
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── tabs.tsx
│   │   ├── textarea.tsx
│   │   └── progress.tsx
│   ├── Header.tsx                # 头部导航
│   ├── FileUpload.tsx            # 文件上传组件
│   ├── MarkdownPreview.tsx       # Markdown 预览组件
│   ├── PDFViewer.tsx             # PDF 查看器（含高亮overlay）
│   ├── ImageViewer.tsx           # 图片查看器
│   ├── DocxViewer.tsx            # Word 查看器
│   ├── SplitComparisonView.tsx   # 对照视图组件
│   └── ConversionHistory.tsx     # 转换历史记录
├── lib/                          # 工具库
│   ├── siliconflow.ts            # 硅基流动 OCR 调用
│   ├── file-processor.ts         # 文件处理服务
│   ├── pdf-page-count.ts         # PDF 页数统计
│   └── utils.ts                  # 通用工具函数
├── types/                        # TypeScript 类型定义
│   └── index.ts
├── .env.local                    # 环境变量
├── next.config.js                # Next.js 配置
├── tailwind.config.ts            # Tailwind CSS 配置
├── tsconfig.json                 # TypeScript 配置
└── package.json
```

---

## API 文档

### POST /api/convert/stream

上传文件并转换为 Markdown（流式响应）。

**请求：**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `file` (File), `startPage` (number, 可选), `endPage` (number, 可选)

**SSE 事件：**
```typescript
// 开始转换
event: start
data: {}

// 页面信息
event: pageInfo
data: { startPage: 1, endPage: 5 }

// 进度更新
event: progress
data: { message: "正在处理第 1 页...", currentPage: 1, totalPages: 5 }

// 转换完成
event: complete
data: {
  markdown: "# 标题\n\n内容...",
  metadata: [{ block_id: "p1_b0", page: 1, label: "title", ... }],
  meta: { filename: "example.pdf", type: "pdf", pages: 5 }
}

// 转换失败
event: error
data: { error: "错误信息" }
```

### POST /api/pdf/page-count

获取 PDF 文件的页数。

**请求：**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `file` (File)

**响应：**
```json
{
  "success": true,
  "pageCount": 10
}
```

### GET /api/health

检查服务状态。

**响应：**
```json
{
  "status": "ok",
  "hasApiKey": true,
  "version": "1.0.0"
}
```

---

## 环境变量

| 变量名 | 说明 | 默认值 | 必填 |
|--------|------|--------|------|
| `SILICONFLOW_API_KEY` | 硅基流动 API Key | - | ✅ |
| `SILICONFLOW_API_BASE` | API 基础地址 | `https://api.siliconflow.cn/v1` | ❌ |
| `SILICONFLOW_MODEL` | OCR 模型名称 | `deepseek-ai/DeepSeek-OCR` | ❌ |
| `MAX_FILE_SIZE` | 最大文件大小（MB） | `30` | ❌ |
| `MAX_CONCURRENT_PAGES` | PDF 并发处理页数 | `2` | ❌ |

---

## 技术栈

### 前端
- **框架**: Next.js 14.2.3 (App Router)
- **UI**: React 18.2.0 + TypeScript 5.1.6
- **样式**: TailwindCSS 3.3.2
- **图标**: Lucide React
- **Markdown 渲染**: react-markdown + remark-gfm + rehype-highlight

### 后端
- **API**: Next.js API Routes
- **文件处理**:
  - PDF: pdfjs-dist
  - Word: mammoth
  - 图片: Canvas API
- **OCR**: 硅基流动 DeepSeek-OCR API

---

## 部署

### Vercel 部署（推荐）

1. Fork 本项目到 GitHub
2. 在 [Vercel](https://vercel.com) 中导入项目
3. 配置环境变量 `SILICONFLOW_API_KEY`
4. 自动部署完成

### Docker 部署

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# 构建镜像
docker build -t pdf2markdown .

# 运行容器
docker run -p 3000:3000 \
  -e SILICONFLOW_API_KEY=your_key \
  pdf2markdown
```

### 传统服务器部署

```bash
# 构建
npm run build

# 使用 PM2 运行
pm2 start npm --name "pdf2markdown" -- start
```

---

## 常见问题

### OCR 失败或返回空内容

**可能原因：**
- API Key 未配置或已失效
- 上传的图片/PDF 清晰度不够
- 文件内容过于复杂（手写文字、特殊符号）

**解决方法：**
- 检查 `.env.local` 中的 API Key 是否正确
- 使用更清晰的扫描件或高分辨率图片
- 对于复杂文档，手动调整转换结果

### PDF 转换超时

**可能原因：**
- PDF 文件过大或页数过多
- 并发处理页数过多

**解决方法：**
- 在 `.env.local` 中设置 `MAX_CONCURRENT_PAGES=1`
- 使用页面范围功能分批转换

### 依赖安装失败

**解决方法：**
```bash
# 使用 legacy-peer-deps
npm install --legacy-peer-deps

# 或使用其他包管理器
pnpm install
# 或
yarn install
```

---

## 开发指南

### 本地开发

```bash
# 安装依赖
npm install --legacy-peer-deps

# 启动开发服务器
npm run dev

# 运行类型检查
npm run lint

# 构建生产版本
npm run build
```

### 代码规范

- 使用 TypeScript 类型注解
- 组件使用函数式组件 + Hooks
- 遵循 ESLint 规则
- 添加必要的注释

### 调试技巧

1. 查看 Next.js 日志了解 API 调用详情
2. 使用浏览器开发者工具查看网络请求
3. 检查环境变量是否正确加载

---

## 贡献指南

欢迎提交 Issue 和 Pull Request！

### 开发流程

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

---

## 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件

---

## 致谢

- [Next.js](https://nextjs.org/) - React 框架
- [TailwindCSS](https://tailwindcss.com/) - CSS 框架
- [硅基流动](https://siliconflow.cn/) - DeepSeek-OCR API
- [pdfjs-dist](https://mozilla.github.io/pdf.js/) - PDF 处理
- [mammoth](https://github.com/mwilliamson/mammoth.js) - Word 文档处理

---

<div align="center">

**Made with ❤️ by PDF2Markdown Team**

[Star](https://github.com/yourusername/pdf2markdown) · [Report Bug](https://github.com/yourusername/pdf2markdown/issues) · [Request Feature](https://github.com/yourusername/pdf2markdown/issues)

</div>
