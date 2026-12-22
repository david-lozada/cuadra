export interface Brand {
  id: string;
  name: string;
  description?: string | null;
  available: boolean;
  productCount?: number;
  _count?: { products: number };
  createdAt: string;
  updatedAt: string;
}

export interface CreateBrandRequest {
  name: string;
  description?: string;
}

export interface UpdateBrandRequest {
  name?: string;
  description?: string | null;
  available?: boolean;
}
