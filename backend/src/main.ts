import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { mkdir } from 'node:fs/promises';
import { getJwtSecret } from './admin/token.util.js';
import { AppModule } from './app.module.js';
import { parseAllowedCorsOrigins } from './common/env-config.util.js';
import { UPLOADS_DIR } from './common/paths.js';
import { ensureDatabaseExists } from './database/ensure-database.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Fail-fast ở production nếu JWT_SECRET yếu/mặc định hoặc CORS_ORIGIN dùng wildcard (NFR-06, CFG-06)
  getJwtSecret();
  const isProd = process.env.NODE_ENV === 'production';
  const { origins: parsedOrigins, hasWildcard } = parseAllowedCorsOrigins(
    process.env.CORS_ORIGIN,
  );
  if (isProd && (hasWildcard || parsedOrigins.length === 0)) {
    throw new Error(
      'CORS_ORIGIN không hợp lệ cho production: phải khai báo danh sách domain cụ thể (không dùng *).',
    );
  }
  const allowedOrigins =
    parsedOrigins.length > 0 ? parsedOrigins : ['http://localhost:9999'];

  await mkdir(UPLOADS_DIR, { recursive: true });
  await ensureDatabaseExists();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Tin tưởng 1 lớp Reverse Proxy (Nginx / Cloudflare) để req.ip đọc đúng IP thực của khách hàng
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.use(json({ limit: '100kb' }));
  app.use(urlencoded({ extended: true, limit: '100kb' }));

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  app.useStaticAssets(UPLOADS_DIR, {
    prefix: '/uploads/',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number.parseInt(process.env.PORT ?? '9998', 10);
  await app.listen(port);
  logger.log(`Backend API đang chạy tại: http://localhost:${port}/api`);
}

await bootstrap();
