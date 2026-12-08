import type { Review } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { PaginatedReviews, ReviewDTO } from "@/types/review";

export function serializeReview(review: Review): ReviewDTO {
  return {
    id: review.id,
    customerName: review.customerName,
    maskedPhone: review.maskedPhone,
    brand: review.brand,
    orderCode: review.orderCode,
    rating: review.rating,
    tags: review.tags,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  };
}

export async function getReviewsPage(
  userId: string,
  page = 1,
  pageSize = 12,
  filters?: {
    brand?: string;
    rating?: number;
    query?: string;
  },
): Promise<PaginatedReviews> {
  const brandFilter = filters?.brand?.trim();
  const ratingFilter =
    filters?.rating && filters.rating >= 1 && filters.rating <= 5
      ? filters.rating
      : undefined;
  const search = filters?.query?.trim();

  const where = {
    userId,
    ...(brandFilter && brandFilter !== "ALL"
      ? { brand: { equals: brandFilter, mode: "insensitive" as const } }
      : {}),
    ...(ratingFilter ? { rating: ratingFilter } : {}),
    ...(search
      ? {
          OR: [
            { customerName: { contains: search, mode: "insensitive" as const } },
            { maskedPhone: { contains: search, mode: "insensitive" as const } },
            { orderCode: { contains: search, mode: "insensitive" as const } },
            { brand: { contains: search, mode: "insensitive" as const } },
            { comment: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [total, items, aggregate, brandGroups] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.review.aggregate({
      where: { userId },
      _avg: { rating: true },
    }),
    prisma.review.groupBy({
      by: ["brand"],
      where: { userId },
      _count: { brand: true },
      orderBy: { _count: { brand: "desc" } },
    }),
  ]);

  return {
    items: items.map(serializeReview),
    page,
    pageSize,
    total,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    averageRating: Number((aggregate._avg.rating ?? 0).toFixed(2)),
    brands: brandGroups.map((row) => ({
      brand: row.brand,
      count: row._count.brand,
    })),
  };
}
