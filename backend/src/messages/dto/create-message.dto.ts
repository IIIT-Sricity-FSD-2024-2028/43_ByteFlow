import { IsNumber, IsString, IsOptional } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateMessageDto {
  @ApiProperty({ description: "User ID of the sender" })
  @IsNumber()
  senderId: number;

  @ApiProperty({ description: "User ID of the receiver" })
  @IsNumber()
  receiverId: number;

  @ApiProperty({ description: "Content of the message" })
  @IsString()
  content: string;

  @ApiProperty({ description: "Timestamp of the message", required: false })
  @IsOptional()
  @IsString()
  timestamp?: string;
}
