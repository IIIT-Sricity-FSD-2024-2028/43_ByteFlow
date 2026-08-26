import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { jwtSecret } from "./jwt.config";

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: jwtSecret(),
        signOptions: { expiresIn: "24h" },
      }),
    }),
  ],
  exports: [JwtModule],
})
export class JwtAuthModule {}
