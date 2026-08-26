import { IsBoolean, IsOptional } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpdateMessageDto {
  @ApiProperty({
    description: "Whether the message has been read",
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isRead?: boolean;
}
