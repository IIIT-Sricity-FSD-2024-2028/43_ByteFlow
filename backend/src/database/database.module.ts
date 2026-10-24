import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { join } from "path";
import { ALL_ENTITIES } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>("DATABASE_URL");
        if (!url) {
          throw new Error(
            "DATABASE_URL is not set. Run `bash backend/scripts/pg-local.sh init` or configure backend/.env.",
          );
        }
        return {
          type: "postgres" as const,
          url,
          entities: ALL_ENTITIES,
          migrations: [join(__dirname, "migrations", "*{.ts,.js}")],
          migrationsTableName: "typeorm_migrations",
          migrationsRun: config.get<string>("DB_RUN_MIGRATIONS") !== "false",
          synchronize: false,
          logging:
            config.get<string>("DB_LOG") === "true"
              ? (["error", "warn", "query"] as any)
              : (["error"] as any),
          ssl:
            config.get<string>("DB_SSL") === "true"
              ? {
                  rejectUnauthorized:
                    config.get<string>("DB_SSL_REJECT_UNAUTHORIZED") !== "false",
                }
              : false,
          retryAttempts: 10,
          retryDelay: 2000,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
