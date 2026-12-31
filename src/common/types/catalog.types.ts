export type PetType = 'DOG' | 'CAT' | 'ALL';
export type ProductCategory = 'FOOD' | 'ACCESSORY' | 'HYGIENE' | 'HEALTH' | 'TOY';
export type ServiceCategory = 'SPA' | 'GROOMING' | 'VET_CHECKUP' | 'VACCINATION' | 'HOTEL';

export interface MediaAttachmentItem {
  objectKey: string;
  url: string;
  mediaType: 'IMAGE' | 'VIDEO';
  contentType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
}

export interface MediaAttachmentPayload {
  objectKey: string;
  url?: string;
  contentType?: string;
  fileName?: string;
  fileSize?: number;
}

export interface ReviewItem {
  id: string;
  userId?: string;
  orderId?: string | null;
  targetType?: 'PRODUCT' | 'SERVICE';
  targetId?: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase?: boolean;
  media?: MediaAttachmentItem[];
  createdAt: string;
}

export interface Product {
  id: string;
  createdAt?: string;
  slug: string;
  sku: string;
  name: string;
  shortDescription: string;
  description: string;
  category: ProductCategory;
  petType: PetType;
  brand: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl: string;
  imageObjectKey?: string | null;
  ratingAvg: number;
  reviewCount: number;
  isFlashSale?: boolean;
  regularPrice?: number;
  listPrice?: number | null;
  flashSaleId?: string | null;
  flashSaleEndsAt?: string | null;
  flashSaleSold?: number;
  flashSaleLimit?: number;
  reviews?: ReviewItem[];
}

export interface PetService {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  category: ServiceCategory;
  petType: PetType;
  durationMinutes: number;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  imageObjectKey?: string | null;
  ratingAvg: number;
  reviewCount: number;
  reminderCycleDays?: number | null;
  recommendedProductIds?: string[];
  reviews?: ReviewItem[];
}

export interface ComboPackage {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  serviceId: string;
  productId: string;
  comboPrice: number;
  originalTotal: number;
  imageUrl: string;
}

export interface CatalogQuery {
  search?: string;
  category?: string;
  petType?: PetType;
  minPrice?: number;
  maxPrice?: number;
  isFlashSale?: boolean;
  sortBy?: 'featured' | 'newest' | 'best_selling' | 'price_asc' | 'price_desc' | 'rating_desc';
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
