/**
 * 健康检查 API
 * GET /api/health
 */

import { NextResponse } from 'next/server'
import { hasApiKey } from '@/lib/siliconflow'
import type { HealthResponse } from '@/types'

export async function GET() {
  const hasKey = hasApiKey()

  const response: HealthResponse = {
    status: 'ok',
    hasApiKey: hasKey,
    version: '1.0.0',
  }

  return NextResponse.json(response)
}

export const dynamic = 'force-dynamic'
