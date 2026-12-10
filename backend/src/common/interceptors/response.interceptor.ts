import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map } from 'rxjs';

// Same success envelope as the original FarmOps API: { success, data }. Files are sent as they are.
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data) => (data instanceof StreamableFile || (typeof data === 'string' && String(context.switchToHttp().getResponse().getHeader('Content-Type') ?? '').startsWith('text/csv')) ? data : { success: true, data: data ?? null })));
  }
}
