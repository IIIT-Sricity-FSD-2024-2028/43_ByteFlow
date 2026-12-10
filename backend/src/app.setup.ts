import { BadRequestException, INestApplication, ValidationError, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getDataSourceToken } from '@nestjs/typeorm';
import { countRequests, recordError } from './operations/error-log';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

const fieldErrors = (errors: ValidationError[], parent = ''): { field: string; message: string }[] =>
  errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}).map((message) => ({ field: parent + error.property, message })),
    ...fieldErrors(error.children ?? [], `${parent}${error.property}.`),
  ]);

// Global HTTP conventions: /api prefix, validation, response shapes, CORS and docs.
export function setupApp(app: INestApplication) {
  const config = app.get(ConfigService);
  const origins = config.getOrThrow<string>('CORS_ORIGINS').split(',').map((o) => o.trim()).filter((o) => o && o !== '*');
  const production = config.get('NODE_ENV') === 'production';

  // Swagger UI needs inline assets, so CSP is only enforced where the docs are not served.
  app.use(countRequests);
  app.use(helmet({ contentSecurityPolicy: production ? undefined : false }));
  app.enableCors({ origin: origins, credentials: true });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) => new BadRequestException({ message: 'Validation failed', errors: fieldErrors(errors) }),
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());
  const db = app.get(getDataSourceToken());
  app.useGlobalFilters(new AllExceptionsFilter((method, path, error) => void recordError(db, method, path, error).catch(() => {})));
  app.enableShutdownHooks();

  if (!production) {
    const document = new DocumentBuilder().setTitle('FarmOps API').setVersion('0.1').addCookieAuth('farmops_session').build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, document));
  }
}
