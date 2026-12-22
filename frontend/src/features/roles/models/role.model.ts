export interface Role {
  id: string;
  name: string;
  slug: string;
  type: string;
  level: number;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}
