import { AgriculturalProduct } from "../agribazaar.service";

/**
 * Mock agricultural product catalog.
 * Structure matches the expected official AgriBazaar API response shape
 * so the frontend and service layer require no changes when switching to live data.
 */
export const MOCK_AGRICULTURAL_PRODUCTS: AgriculturalProduct[] = [
  {
    id: 1,
    name: "Hybrid Tomato Seeds (Arka Vikas)",
    category: "Seeds",
    resourceType: "Vegetable Seeds",
    price: 250,
    description:
      "High-yield hybrid tomato seeds suitable for Indian climates. 50g pack.",
    image:
      "https://images.unsplash.com/photo-1592840068981-0219a8a85757?w=400&h=300&fit=crop",
    available: true,
    stock: 120,
    productUrl: null,
  },
  {
    id: 2,
    name: "Basmati Rice Seeds (Pusa 1121)",
    category: "Seeds",
    resourceType: "Cereal Seeds",
    price: 890,
    description:
      "Premium long-grain basmati rice seeds. 5 kg pack for paddy cultivation.",
    image:
      "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop",
    available: true,
    stock: 45,
    productUrl: null,
  },
  {
    id: 3,
    name: "Organic Mustard Seeds",
    category: "Seeds",
    resourceType: "Oilseed",
    price: 180,
    description: "Certified organic mustard seeds for rabi season. 1 kg pack.",
    image:
      "https://images.unsplash.com/photo-1604977049384-8913384720f1?w=400&h=300&fit=crop",
    available: true,
    stock: 80,
    productUrl: null,
  },
  {
    id: 4,
    name: "Urea Fertilizer (46% N)",
    category: "Fertilizers",
    resourceType: "Nitrogen Fertilizer",
    price: 266,
    description:
      "Standard urea fertilizer for nitrogen supplementation. 50 kg bag.",
    image:
      "https://images.unsplash.com/photo-1625246333195-78d9c090ad8a?w=400&h=300&fit=crop",
    available: true,
    stock: 200,
    productUrl: null,
  },
  {
    id: 5,
    name: "DAP Fertilizer (18-46-0)",
    category: "Fertilizers",
    resourceType: "Phosphatic Fertilizer",
    price: 1350,
    description:
      "Di-ammonium phosphate for root development and flowering. 50 kg bag.",
    image:
      "https://images.unsplash.com/photo-1574943320219-553f1c994a8c?w=400&h=300&fit=crop",
    available: true,
    stock: 75,
    productUrl: null,
  },
  {
    id: 6,
    name: "Vermicompost Organic Manure",
    category: "Fertilizers",
    resourceType: "Organic Fertilizer",
    price: 450,
    description:
      "Rich organic vermicompost for soil health improvement. 25 kg bag.",
    image:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&h=300&fit=crop",
    available: true,
    stock: 60,
    productUrl: null,
  },
  {
    id: 7,
    name: "Chlorpyrifos 20% EC Insecticide",
    category: "Pesticides",
    resourceType: "Insecticide",
    price: 520,
    description:
      "Broad-spectrum insecticide for bollworm and stem borer control. 1 litre.",
    image:
      "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=400&h=300&fit=crop",
    available: true,
    stock: 35,
    productUrl: null,
  },
  {
    id: 8,
    name: "Copper Oxychloride Fungicide",
    category: "Pesticides",
    resourceType: "Fungicide",
    price: 380,
    description:
      "Protective fungicide for blight and leaf spot diseases. 500g pack.",
    image:
      "https://images.unsplash.com/photo-1464226184884-fa280b87c0d5?w=400&h=300&fit=crop",
    available: false,
    stock: 0,
    productUrl: null,
  },
  {
    id: 9,
    name: "Neem Oil Organic Pesticide",
    category: "Pesticides",
    resourceType: "Organic Pesticide",
    price: 295,
    description:
      "Natural neem-based pesticide safe for organic farming. 500 ml bottle.",
    image:
      "https://images.unsplash.com/photo-1593693395680-d27e33574698?w=400&h=300&fit=crop",
    available: true,
    stock: 90,
    productUrl: null,
  },
  {
    id: 10,
    name: "Mini Power Tiller (5 HP)",
    category: "Farming Equipment",
    resourceType: "Power Tiller",
    price: 45000,
    description:
      "Compact diesel power tiller for small and medium farms. Includes rotavator attachment.",
    image:
      "https://images.unsplash.com/photo-1625246333195-78d9c090ad8a?w=400&h=300&fit=crop",
    available: true,
    stock: 8,
    productUrl: null,
  },
  {
    id: 11,
    name: "Seed Drill Machine (9 Row)",
    category: "Farming Equipment",
    resourceType: "Sowing Equipment",
    price: 28000,
    description:
      "Tractor-mounted seed drill for uniform sowing. Suitable for wheat and pulses.",
    image:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=300&fit=crop",
    available: true,
    stock: 5,
    productUrl: null,
  },
  {
    id: 12,
    name: "Drip Irrigation Kit (1 Acre)",
    category: "Irrigation Equipment",
    resourceType: "Drip System",
    price: 18500,
    description:
      "Complete drip irrigation setup with mainline, laterals, and emitters for 1 acre.",
    image:
      "https://images.unsplash.com/photo-1625246333195-78d9c090ad8a?w=400&h=300&fit=crop",
    available: true,
    stock: 15,
    productUrl: null,
  },
  {
    id: 13,
    name: "Submersible Water Pump (3 HP)",
    category: "Irrigation Equipment",
    resourceType: "Water Pump",
    price: 12500,
    description:
      "Borewell submersible pump with thermal overload protection. 3 HP, 50mm outlet.",
    image:
      "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=300&fit=crop",
    available: true,
    stock: 12,
    productUrl: null,
  },
  {
    id: 14,
    name: "Sprinkler Irrigation Set",
    category: "Irrigation Equipment",
    resourceType: "Sprinkler System",
    price: 3200,
    description:
      "Portable sprinkler set for field crops and nurseries. Covers up to 0.5 acre.",
    image:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&h=300&fit=crop",
    available: true,
    stock: 40,
    productUrl: null,
  },
  {
    id: 15,
    name: "Khurpi Hand Hoe",
    category: "Farming Tools",
    resourceType: "Hand Tool",
    price: 180,
    description:
      "Traditional khurpi for weeding and soil loosening. Hardened steel blade with wooden handle.",
    image:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&h=300&fit=crop",
    available: true,
    stock: 150,
    productUrl: null,
  },
  {
    id: 16,
    name: "Pruning Shears (Professional)",
    category: "Farming Tools",
    resourceType: "Cutting Tool",
    price: 650,
    description:
      "Heavy-duty pruning shears for fruit trees and vineyard maintenance.",
    image:
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400&h=300&fit=crop",
    available: true,
    stock: 55,
    productUrl: null,
  },
  {
    id: 17,
    name: "Sickle (Hasiya) - Pack of 5",
    category: "Farming Tools",
    resourceType: "Harvesting Tool",
    price: 420,
    description:
      "Curved sickles for harvesting wheat, paddy, and grass. Pack of 5 units.",
    image:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=300&fit=crop",
    available: true,
    stock: 100,
    productUrl: null,
  },
  {
    id: 18,
    name: "Combine Harvester (Mini)",
    category: "Farming Equipment",
    resourceType: "Harvesting Equipment",
    price: 850000,
    description:
      "Self-propelled mini combine harvester for paddy and wheat. 35 HP engine.",
    image:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=300&fit=crop",
    available: false,
    stock: 0,
    productUrl: null,
  },
];
