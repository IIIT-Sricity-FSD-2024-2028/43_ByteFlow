import { IsString, IsNotEmpty, IsOptional, Matches } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateFarmerDto {
  @ApiProperty({ example: "John Doe" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: "9876543212" })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{10,15}$/, { message: "Phone must be 10-15 digits" })
  phone: string;

  @ApiProperty({ example: "Village, District, State" })
  @IsString()
  @IsNotEmpty()
  location: string;

  @ApiProperty({ example: "2-5" })
  @IsString()
  @IsNotEmpty()
  land_area: string;

  @ApiProperty({ example: "Owned" })
  @IsString()
  @IsNotEmpty()
  land_ownership: string;

  @ApiProperty({ example: "Alluvial" })
  @IsString()
  @IsNotEmpty()
  soil_type: string;

  @ApiProperty({ example: "Borewell" })
  @IsString()
  @IsNotEmpty()
  water_source: string;

  @ApiProperty({ example: "Wheat" })
  @IsString()
  @IsNotEmpty()
  past_crop: string;

  @ApiPropertyOptional({ example: "Waterlogging in monsoon" })
  @IsString()
  @IsOptional()
  land_problem?: string;

  @ApiPropertyOptional({
    type: Object,
    description: "Farmer's selected supervision subscription package",
    example: {
      packageName: "Standard Package",
      billingCycle: "yearly",
      totalPrice: 16200,
    },
  })
  @IsOptional()
  subscription?: any;
}
