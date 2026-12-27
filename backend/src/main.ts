import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { mkdir } from 'node:fs/promises';
import { AppModule } from './app.module.js';
import { UPLOADS_DIR } from './common/paths.js';
import { ensureDatabaseExists } from './database/ensure-database.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  await mkdir(UPLOADS_DIR, { recursive: true });
  await ensureDatabaseExists();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Tin tưởng 1 lớp Reverse Proxy (Nginx / Cloudflare) để Rate Limiter đọc đúng IP thực của khách hàng
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.use(json({ limit: '100kb' }));
  app.use(urlencoded({ extended: true, limit: '100kb' }));

  const corsOriginEnv = (process.env.CORS_ORIGIN ?? 'http://localhost:9999').trim();
  const allowedOrigins = corsOriginEnv
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const useWildcardCors = corsOriginEnv === '*' || corsOriginEnv === 'reflect';

  app.enableCors({
    origin: useWildcardCors
      ? true
      : allowedOrigins.length > 0
        ? allowedOrigins
        : ['http://localhost:9999'],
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
