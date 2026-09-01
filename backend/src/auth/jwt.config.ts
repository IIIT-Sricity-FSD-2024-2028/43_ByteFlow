import { InternalServerErrorException } from "@nestjs/common";

export function jwtSecret(): string {
  const s = process.env.JWT_SECRET;

  if (!s && process.env.NODE_ENV !== "test") {
    throw new InternalServerErrorException("JWT_SECRET is not configured");
  }

  return s || "test-jwt-secret-key-12345-byteflow";
}
