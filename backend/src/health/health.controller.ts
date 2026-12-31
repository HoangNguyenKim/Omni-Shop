import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  type HealthIndicatorResult,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { validateOperationalEnv } from '../common/env-config.util.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      async (): Promise<HealthIndicatorResult> => {
        const envCheck = validateOperationalEnv(false);
        const isProd = process.env.NODE_ENV === 'production';
        if (isProd && !envCheck.valid) {
          return {
            config: {
              status: 'down',
              missing: envCheck.missing,
            },
          };
        }
        return {
          config: {
            status: 'up',
            missingInDev: envCheck.missing,
            warnings: envCheck.warnings,
          },
        };
      },
    ]);
  }
}
