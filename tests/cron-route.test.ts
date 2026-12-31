import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { rpcMock, promoteMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  promoteMock: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: rpcMock }),
}))

vi.mock('@/lib/sensor/pipeline', () => ({
  promoteCorroboratedSensorEvents: promoteMock,
}))

import { GET, POST } from '@/app/api/cron/sla/route'

const SECRET = 'test-cron-secret-value-123456'
const originalSecret = process.env.CRON_SECRET

function request(headers: Record<string, string> = {}, method = 'GET') {
  return new Request('http://localhost/api/cron/sla', { method, headers })
}

describe('/api/cron/sla authorization', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    promoteMock.mockReset()
    rpcMock.mockImplementation(async (name: string) =>
      name === 'run_sla_escalation'
        ? { data: { escalated: 1, reminded: 2 }, error: null }
        : { data: null, error: null },
    )
    promoteMock.mockResolvedValue({ promoted: 1, reportIds: ['report-1'], skipped: 3 })
  })

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = originalSecret
  })

  it('fails closed when CRON_SECRET is not configured', async () => {
    delete process.env.CRON_SECRET
    const response = await GET(request())
    expect(response.status).toBe(503)
    expect((await response.json()).error).toBe('cron_not_configured')
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects a too-short CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'short'
    const response = await GET(request({ Authorization: 'Bearer short' }))
    expect(response.status).toBe(503)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects requests without a bearer secret', async () => {
    process.env.CRON_SECRET = SECRET
    const response = await GET(request())
    expect(response.status).toBe(401)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects a wrong bearer secret', async () => {
    process.env.CRON_SECRET = SECRET
    const response = await GET(request({ Authorization: 'Bearer not-the-secret' }))
    expect(response.status).toBe(401)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('does not accept the spoofable x-vercel-cron header on its own', async () => {
    process.env.CRON_SECRET = SECRET
    const response = await GET(request({ 'x-vercel-cron': '1' }))
    expect(response.status).toBe(401)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('runs SLA escalation, sensor promotion and analytics refresh with the correct secret', async () => {
    process.env.CRON_SECRET = SECRET
    const response = await GET(request({ Authorization: `Bearer ${SECRET}` }))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.sla).toEqual({ escalated: 1, reminded: 2 })
    expect(body.promotion).toEqual({ promoted: 1, skipped: 3 })
    expect(body.analytics_refreshed).toBe(true)
    expect(rpcMock).toHaveBeenCalledWith('run_sla_escalation')
    expect(rpcMock).toHaveBeenCalledWith('refresh_public_analytics', { p_city: 'Kanpur' })
    expect(promoteMock).toHaveBeenCalledTimes(1)
  })

  it('accepts POST with the same authorization', async () => {
    process.env.CRON_SECRET = SECRET
    const response = await POST(request({ Authorization: `Bearer ${SECRET}` }, 'POST'))
    expect(response.status).toBe(200)
  })

  it('returns 500 when the escalation RPC fails', async () => {
    process.env.CRON_SECRET = SECRET
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })
    const response = await GET(request({ Authorization: `Bearer ${SECRET}` }))
    expect(response.status).toBe(500)
    expect((await response.json()).error).toBe('sla_failed')
    expect(promoteMock).not.toHaveBeenCalled()
  })
})
