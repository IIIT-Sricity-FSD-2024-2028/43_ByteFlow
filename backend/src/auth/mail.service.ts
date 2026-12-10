import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Delivery = 'console' | 'unconfigured';

// No email provider yet. Development prints codes to the server log; production sends nothing.
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');

  constructor(private readonly config: ConfigService) {}

  get delivery(): Delivery {
    return this.config.get('NODE_ENV') === 'development' ? 'console' : 'unconfigured';
  }

  async sendResetCode(email: string, code: string) {
    if (this.delivery === 'console') this.logger.warn(`Password reset code for ${email}: ${code} (valid 15 minutes)`);
    else this.logger.error('Password reset requested but email delivery is not configured.');
  }
}
