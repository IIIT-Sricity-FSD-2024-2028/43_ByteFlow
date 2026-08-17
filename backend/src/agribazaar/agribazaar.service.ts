import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MOCK_AGRICULTURAL_PRODUCTS } from "./data/mock-products";

export interface AgriculturalProduct {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  available: boolean;
  stock?: number;
  resourceType?: string;
  productUrl: string | null;
}

/**
 * AgriBazaar integration service layer.
 *
 * There is no publicly documented AgriBazaar API for third-party product integration.
 * This service uses mock data by default. When AgriBazaar provides official API access,
 * replace the mock methods below with real HTTP calls using credentials from env vars:
 *
 *   AGRIBAZAAR_API_URL      - Official API base URL (when available)
 *   AGRIBAZAAR_API_KEY      - API key (backend only, never expose to frontend)
 *   AGRIBAZAAR_MODE         - "mock" (default) | "live"
 *   AGRIBAZAAR_MARKETPLACE_URL - Fallback marketplace link (default: https://trade.agribazaar.com/home)
 */
@Injectable()
export class AgribazaarService {
  private readonly mode: string;
  private readonly marketplaceUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.mode = this.configService.get<string>("AGRIBAZAAR_MODE") || "mock";
    this.marketplaceUrl =
      this.configService.get<string>("AGRIBAZAAR_MARKETPLACE_URL") ||
      "https://trade.agribazaar.com/home";
  }

  isDemoMode(): boolean {
    return this.mode !== "live";
  }

  getMarketplaceUrl(): string {
    return this.marketplaceUrl;
  }

  /**
   * TODO: When official AgriBazaar API is available, call:
   *   GET {AGRIBAZAAR_API_URL}/products
   * with Authorization header using AGRIBAZAAR_API_KEY.
   */
  async getProducts(): Promise<AgriculturalProduct[]> {
    if (this.mode === "live") {
      // return this.fetchFromAgribazaarApi('/products');
      throw new Error("Live AgriBazaar API integration is not yet configured.");
    }
    return [...MOCK_AGRICULTURAL_PRODUCTS];
  }

  /**
   * TODO: Replace with official API search endpoint when available.
   */
  async searchProducts(query: string): Promise<AgriculturalProduct[]> {
    const normalized = (query || "").trim().toLowerCase();
    const products = await this.getProducts();
    if (!normalized) return products;

    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(normalized) ||
        p.category.toLowerCase().includes(normalized) ||
        (p.resourceType || "").toLowerCase().includes(normalized) ||
        p.description.toLowerCase().includes(normalized),
    );
  }

  /**
   * TODO: Replace with official API category filter when available.
   */
  async getProductsByCategory(category: string): Promise<AgriculturalProduct[]> {
    const products = await this.getProducts();
    if (!category || category.toLowerCase() === "all") return products;

    const categoryMap: Record<string, string> = {
      seeds: "Seeds",
      fertilizers: "Fertilizers",
      pesticides: "Pesticides",
      equipment: "Farming Equipment",
      irrigation: "Irrigation Equipment",
      tools: "Farming Tools",
    };

    const target =
      categoryMap[category.toLowerCase()] ||
      category;

    return products.filter(
      (p) => p.category.toLowerCase() === target.toLowerCase(),
    );
  }

  /**
   * TODO: Replace with official API product detail endpoint when available.
   */
  async getProductDetails(productId: number): Promise<AgriculturalProduct> {
    const products = await this.getProducts();
    const product = products.find((p) => p.id === productId);
    if (!product) {
      throw new NotFoundException(`Product with ID ${productId} not found`);
    }
    return product;
  }

  sortProducts(
    products: AgriculturalProduct[],
    sort: "price-asc" | "price-desc" | "",
  ): AgriculturalProduct[] {
    if (!sort) return products;
    const sorted = [...products];
    if (sort === "price-asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sort === "price-desc") {
      sorted.sort((a, b) => b.price - a.price);
    }
    return sorted;
  }

  // /**
  //  * Example stub for future official AgriBazaar API integration.
  //  * Uncomment and implement when credentials and endpoints are provided by AgriBazaar.
  //  */
  // private async fetchFromAgribazaarApi(path: string): Promise<AgriculturalProduct[]> {
  //   const apiUrl = this.configService.get<string>("AGRIBAZAAR_API_URL");
  //   const apiKey = this.configService.get<string>("AGRIBAZAAR_API_KEY");
  //   if (!apiUrl || !apiKey) {
  //     throw new Error("AgriBazaar API credentials are not configured.");
  //   }
  //   const response = await fetch(`${apiUrl}${path}`, {
  //     headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
  //   });
  //   if (!response.ok) throw new Error("AgriBazaar API request failed.");
  //   return response.json();
  // }
}
