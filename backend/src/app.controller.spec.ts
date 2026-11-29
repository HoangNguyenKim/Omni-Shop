import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  it('returns API metadata and endpoints list', () => {
    const controller = new AppController(new AppService());
    const info = controller.getInfo();
    expect(info.status).toBe('ok');
    expect(info.endpoints).toContain('POST /api/orders');
  });
});
