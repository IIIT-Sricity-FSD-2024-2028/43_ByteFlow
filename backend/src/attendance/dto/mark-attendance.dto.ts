import { IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class MarkAttendanceDto {
  @ApiPropertyOptional({
    example: 1,
    description:
      "Target worker id. Required when a farmer/supervisor records a worker's attendance; the server fills it for worker self check-in.",
  })
  @IsNumber()
  @IsOptional()
  userId?: number;

  @ApiPropertyOptional({ example: 6 })
  @IsNumber()
  @IsOptional()
  farmerId?: number;

  @ApiPropertyOptional({ example: "2026-04-26" })
  @IsString()
  @IsOptional()
  date?: string;

  @ApiPropertyOptional({
    description:
      "Device-captured position at check-in: { latitude, longitude, accuracy }",
    example: { latitude: 13.6288, longitude: 79.4192, accuracy: 18 },
  })
  @IsObject()
  @IsOptional()
  location?: { latitude: number; longitude: number; accuracy?: number };

  @ApiPropertyOptional({
    description: "Client geolocation failure: permission_denied | timeout | unavailable",
  })
  @IsString()
  @IsOptional()
  locationError?: string;
}
