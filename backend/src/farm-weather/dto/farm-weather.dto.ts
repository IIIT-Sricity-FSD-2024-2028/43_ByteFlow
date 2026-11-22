import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { HAZARD_TYPES } from "../farm-weather.types";

/** Bounding box of India, including both island groups. */
export class CoordinatesDto {
  @IsNumber()
  @Min(6, { message: "The farm location must be inside India" })
  @Max(38, { message: "The farm location must be inside India" })
  latitude: number;

  @IsNumber()
  @Min(68, { message: "The farm location must be inside India" })
  @Max(98, { message: "The farm location must be inside India" })
  longitude: number;
}

/** Farm details a farmer gives while registering. */
export class RegisterFarmDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  villageTown: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  district: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  state: string;

  @Matches(/^[1-9][0-9]{5}$/, { message: "PIN code must be 6 digits" })
  pinCode: string;

  @IsNumber()
  @Min(0.01)
  @Max(100000)
  farmArea: number;

  @IsIn(["Acres", "Hectares", "Bigha", "Gunta"])
  farmAreaUnit: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  soilType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  irrigationSource?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CoordinatesDto)
  coordinates?: CoordinatesDto;
}

export class SendWarningDto {
  @IsIn(HAZARD_TYPES as unknown as string[])
  hazardType: string;

  @IsIn(["low", "medium", "high"])
  severity: string;

  @IsString()
  @Matches(/\S/, { message: "Give the warning a title" })
  @MaxLength(150)
  title: string;

  @IsString()
  @Matches(/\S/, { message: "Tell the farmer what to do" })
  @MaxLength(1000)
  message: string;

  @IsInt()
  @Min(1)
  @Max(168)
  validHours: number;
}
