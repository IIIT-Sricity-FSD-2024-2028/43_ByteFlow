import { Module } from "@nestjs/common";
import { JwtModule as NestJwtModule } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";

@Module({
  imports: [
    NestJwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get("JWT_SECRET") ||
          "byteflow-secret-key-change-in-production",
        signOptions: { expiresIn: "24h" },
      }),
    }),
  ],
  exports: [NestJwtModule],
})
export class JwtModule {}
