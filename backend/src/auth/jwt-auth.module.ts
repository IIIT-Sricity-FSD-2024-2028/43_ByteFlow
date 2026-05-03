import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get("JWT_SECRET") ||
          "byteflow-secret-key-change-in-production",
        signOptions: { expiresIn: "24h" },
      }),
    }),
  ],
  exports: [JwtModule],
})
export class JwtAuthModule {}
