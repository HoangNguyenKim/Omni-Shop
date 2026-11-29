import { describe, expect, it, vi } from 'vitest';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('runs SQL Server health check via TypeOrmHealthIndicator', async () => {
    const mockDb = {
      pingCheck: vi.fn().mockResolvedValue({ sqlserver: { status: 'up' } }),
    };
    const mockHealth = {
      check: vi.fn(async (indicators: Array<() => Promise<unknown>>) => {
        const details = await Promise.all(indicators.map((fn) => fn()));
        return { status: 'ok', details };
      }),
    };

    const controller = new HealthController(
      mockHealth as never,
      mockDb as never,
    );
    const res = await controller.check();
    expect(res.status).toBe('ok');
    expect(mockDb.pingCheck).toHaveBeenCalledWith('sqlserver');
  });
});
