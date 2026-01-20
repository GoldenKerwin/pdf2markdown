/** @type {import('next').NextConfig} */
const nextConfig = {
  // 环境变量仅在服务端可用
  env: {
    SILICONFLOW_API_KEY: process.env.SILICONFLOW_API_KEY,
  },
}

module.exports = nextConfig
