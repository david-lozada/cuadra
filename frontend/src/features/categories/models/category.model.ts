export interface Category {
  id: string;
  name: string;
  description?: string | null;
  idParent?: string | null;
  parent?: { id: string; name: string } | null;
  children?: { id: string; name: string }[];
  available: boolean;
  productCount?: number;
  _count?: { products: number };
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryRequest {
  name: string;
  description?: string;
  idParent?: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  description?: string | null;
  idParent?: string | null;
  available?: boolean;
}
