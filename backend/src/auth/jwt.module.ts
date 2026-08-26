import { Module } from "@nestjs/common";
import { JwtModule as NestJwtModule } from "@nestjs/jwt";
import { jwtSecret } from "./jwt.config";

@Module({
  imports: [
    NestJwtModule.registerAsync({
      useFactory: () => ({
        secret: jwtSecret(),
        signOptions: { expiresIn: "24h" },
      }),
    }),
  ],
  exports: [NestJwtModule],
})
export class JwtModule {}
