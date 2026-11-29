import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './../src/app.module.js';

describe('OmniShop Backend Security & API (e2e)', () => {
  let app: INestApplication<App>;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-e2e-'));
    process.env.DB_OFFLINE_FALLBACK = 'true';
    process.env.LOCAL_STORE_FILE = join(tempDir, 'e2e-store.json');
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'Admin@123456';
    process.env.JWT_SECRET = 'e2e-test-secret-key-2026';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.LOCAL_STORE_FILE;
    await rm(tempDir, { recursive: true, force: true });
  });

  it('GET /api returns service health metadata', async () => {
    const res = await request(app.getHttpServer()).get('/api').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.endpoints).toContain('GET /api/settings');
  });

  it('GET /api/orders/:orderCode blocks unauthenticated IDOR enumeration with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/orders/DH-20261127-01-K9F')
      .expect(401);
  });

  it('POST /api/admin/auth/login issues HttpOnly SameSite=Strict cookie and blocks SVG upload XSS', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/admin/auth/login')
      .send({ username: 'admin', password: 'Admin@123456' })
      .expect(200);

    expect(loginRes.body).toEqual({ username: 'admin' });
    const setCookie = loginRes.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookie) ? setCookie.join(';') : String(setCookie);
    expect(cookieStr).toContain('omnishop_admin_token=');
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Strict');

    // Attempt uploading spoofed SVG renamed as .jpg -> rejected with 400 by Magic-Byte inspection
    await request(app.getHttpServer())
      .post('/api/admin/upload')
      .set('Cookie', setCookie)
      .attach(
        'file',
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
        { filename: 'evil.jpg', contentType: 'image/jpeg' },
      )
      .expect(400);
  });
});
