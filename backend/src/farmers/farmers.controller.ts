import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { FarmersService } from "./farmers.service";
import { CreateFarmerDto } from "./dto/create-farmer.dto";
import { UpdateFarmerDto } from "./dto/update-farmer.dto";

@ApiTags("Farmers")
@Controller("farmers")
export class FarmersController {
  constructor(private readonly service: FarmersService) {}

  @Post()
  @ApiOperation({ summary: "Create a new farmer" })
  @ApiResponse({ status: 201, description: "Farmer created successfully" })
  @ApiResponse({ status: 400, description: "Invalid input data" })
  create(@Body() dto: CreateFarmerDto) {
    return this.service.create(dto);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get farmer by ID" })
  @ApiResponse({ status: 200, description: "Farmer found" })
  @ApiResponse({ status: 404, description: "Farmer not found" })
  findOne(@Param("id") id: string) {
    return this.service.getById(+id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update farmer details" })
  @ApiResponse({ status: 200, description: "Farmer updated successfully" })
  @ApiResponse({ status: 404, description: "Farmer not found" })
  update(@Param("id") id: string, @Body() dto: UpdateFarmerDto) {
    return this.service.update(+id, dto);
  }
}
