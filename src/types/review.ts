export type ReviewDTO = {
  id: string;
  customerName: string;
  maskedPhone: string;
  brand: string;
  orderCode: string | null;
  rating: number;
  tags: string[];
  comment: string;
  createdAt: string;
  updatedAt: string;
};

export type PaginatedReviews = {
  items: ReviewDTO[];
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
  averageRating: number;
  brands: { brand: string; count: number }[];
};
