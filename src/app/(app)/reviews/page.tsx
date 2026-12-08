import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { getReviewsPage } from "@/server/reviews";
import { ReviewList } from "@/components/reviews/review-list";

export const metadata: Metadata = {
  title: "Ulasan Pelanggan",
};

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; brand?: string; q?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const brand = params.brand?.trim() || "ALL";
  const query = params.q ?? "";
  const data = await getReviewsPage(user.id, page, 12, { brand, query });

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Ulasan Pelanggan</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Daftar ulasan dan rating pelanggan dari transaksi yang masuk.
        </p>
      </div>
      <ReviewList data={data} activeBrand={brand} query={query} />
    </div>
  );
}
