import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
  ApiQuery,
} from "@nestjs/swagger";
import { RolesGuard } from "../common/guards/roles.guard";
import { AgribazaarService } from "./agribazaar.service";

@ApiTags("AgriBazaar")
@Controller("agribazaar")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
export class AgribazaarController {
  constructor(private readonly agribazaarService: AgribazaarService) {}

  @Get("config")
  @ApiOperation({
    summary: "Get AgriBazaar integration config (demo mode, marketplace URL)",
  })
  getConfig() {
    return {
      demoMode: this.agribazaarService.isDemoMode(),
      marketplaceUrl: this.agribazaarService.getMarketplaceUrl(),
    };
  }

  @Get("products")
  @ApiOperation({ summary: "Get all agricultural marketplace products" })
  @ApiQuery({ name: "q", required: false, description: "Search query" })
  @ApiQuery({
    name: "category",
    required: false,
    description: "Category filter",
  })
  @ApiQuery({
    name: "sort",
    required: false,
    description: "price-asc | price-desc",
  })
  @ApiResponse({ status: 200, description: "Products retrieved successfully" })
  async getProducts(
    @Query("q") query?: string,
    @Query("category") category?: string,
    @Query("sort") sort?: "price-asc" | "price-desc" | "",
  ) {
    let products =
      category && category.toLowerCase() !== "all"
        ? await this.agribazaarService.getProductsByCategory(category)
        : await this.agribazaarService.getProducts();

    if (query && query.trim()) {
      const normalized = query.trim().toLowerCase();
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(normalized) ||
          p.category.toLowerCase().includes(normalized) ||
          (p.resourceType || "").toLowerCase().includes(normalized) ||
          p.description.toLowerCase().includes(normalized),
      );
    }

    if (sort) {
      products = this.agribazaarService.sortProducts(products, sort);
    }

    return products;
  }

  @Get("products/search")
  @ApiOperation({ summary: "Search agricultural marketplace products" })
  @ApiQuery({ name: "q", required: true, description: "Search query" })
  async searchProducts(@Query("q") query: string) {
    return this.agribazaarService.searchProducts(query || "");
  }

  @Get("products/category/:category")
  @ApiOperation({ summary: "Get products by category" })
  async getProductsByCategory(@Param("category") category: string) {
    return this.agribazaarService.getProductsByCategory(category);
  }

  @Get("products/:id")
  @ApiOperation({ summary: "Get product details by ID" })
  @ApiResponse({ status: 200, description: "Product details retrieved" })
  @ApiResponse({ status: 404, description: "Product not found" })
  async getProductDetails(@Param("id") id: string) {
    return this.agribazaarService.getProductDetails(+id);
  }
}
