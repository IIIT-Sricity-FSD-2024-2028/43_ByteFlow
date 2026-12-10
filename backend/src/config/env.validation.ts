import { plainToInstance, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsString, Matches, Max, Min, IsNumber, IsPositive, MinLength, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string; // Required: a forgotten value must not enable development behaviour.

  @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  PORT: number = 3100;

  @IsString() @IsNotEmpty()
  CORS_ORIGINS: string;

  @Matches(/^postgres(ql)?:\/\/.+/, { message: 'DATABASE_URL must be a postgresql:// URL' })
  DATABASE_URL: string;

  @IsString() @MinLength(32, { message: 'JWT_SECRET must be at least 32 characters' })
  JWT_SECRET: string;

  @Type(() => Number) @IsNumber() @IsPositive()
  SESSION_TTL_HOURS: number = 24;

  @Type(() => Number) @IsInt() @Min(1)
  AUTH_RATE_LIMIT: number = 10;

  // Nominatim-compatible geocoder. Empty turns place search and address checks off.
  @IsString()
  GEOCODER_URL: string = 'https://nominatim.openstreetmap.org';

  // Private folder for verification documents; defaults to backend/storage/uploads.
  @IsString()
  UPLOAD_DIR: string = '';

  @Type(() => Number) @IsInt() @Min(0)
  VERIFICATION_RESUBMIT_COOLDOWN_SECONDS: number = 30;

  // Enables the internal demonstration payment gateway. No real money moves.
  @IsIn(['true', 'false'])
  PAYMENT_DEMO: string = 'false';

  @Type(() => Number) @IsNumber() @IsPositive()
  SUPERVISOR_DISCOVERY_RADIUS_KM: number = 15;

  @IsIn(['true', 'false'])
  DB_SSL: string = 'false';

  @IsIn(['true', 'false'])
  DB_LOG: string = 'false';
}

export function validateEnv(config: Record<string, unknown>) {
  const env = plainToInstance(EnvironmentVariables, config);
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length) {
    const detail = errors.flatMap((e) => Object.values(e.constraints ?? {})).join('; ');
    throw new Error(`Invalid environment configuration: ${detail}. See backend/.env.example.`);
  }
  return env;
}
