"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, Star, Trash2 } from "lucide-react";
import { APP_TIMEZONE } from "@/lib/date-range";
import { createReview, deleteReview } from "@/server/review-actions";
import type { PaginatedReviews } from "@/types/review";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ReviewList({
  data,
  activeBrand,
  query,
}: {
  data: PaginatedReviews;
  activeBrand: string;
  query: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(query);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [brand, setBrand] = useState("kopken");
  const [orderCode, setOrderCode] = useState("");
  const [rating, setRating] = useState("5");
  const [tagsText, setTagsText] = useState("Harga Hemat, Respon Cepat");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateFilters(nextBrand: string, nextQuery: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextBrand && nextBrand !== "ALL") params.set("brand", nextBrand);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/reviews?${qs}` : "/reviews");
    });
  }

  async function confirmDelete() {
    if (!deleteId) return;
    const result = await deleteReview(deleteId);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Ulasan dihapus.");
    setDeleteId(null);
    router.refresh();
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const tags = tagsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const result = await createReview({
      customerName,
      maskedPhone,
      brand,
      orderCode,
      rating: Number(rating),
      tags,
      comment,
    });
    setSubmitting(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success("Ulasan berhasil disimpan.");
    setOpenCreate(false);
    setCustomerName("");
    setMaskedPhone("");
    setOrderCode("");
    setComment("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-white shadow-none">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Total Ulasan</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{data.total}</p>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-none">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Rata-rata Rating</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-2xl font-semibold tabular-nums">
                {data.averageRating > 0 ? data.averageRating.toFixed(1) : "0.0"}
              </span>
              <Star className="size-5 fill-amber-400 text-amber-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white shadow-none">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Brand Teratas</p>
            <p className="mt-1 text-2xl font-semibold capitalize">
              {data.brands[0]?.brand ?? "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => updateFilters("ALL", searchValue)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              activeBrand === "ALL"
                ? "bg-zinc-900 text-white"
                : "bg-zinc-100 text-muted-foreground hover:text-foreground",
            )}
          >
            Semua
          </button>
          {data.brands.map((item) => {
            const active = activeBrand.toLowerCase() === item.brand.toLowerCase();
            return (
              <button
                key={item.brand}
                type="button"
                disabled={pending}
                onClick={() => updateFilters(item.brand, searchValue)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors",
                  active
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-muted-foreground hover:text-foreground",
                )}
              >
                {item.brand} ({item.count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateFilters(activeBrand, searchValue);
            }}
            className="relative flex-1 sm:w-64"
          >
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Cari nama, kode, komentar..."
              className="pl-8"
            />
          </form>
          <Button type="button" onClick={() => setOpenCreate(true)}>
            <Plus className="size-4" />
            Tambah Ulasan
          </Button>
        </div>
      </div>

      {data.items.length === 0 ? (
        <Card className="bg-white shadow-none">
          <CardContent className="flex h-36 items-center justify-center text-sm text-muted-foreground">
            Belum ada ulasan yang masuk.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((review) => (
            <Card key={review.id} className="bg-white shadow-none">
              <CardContent className="flex flex-col gap-3 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{review.customerName}</span>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700">
                        {review.maskedPhone}
                      </span>
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium capitalize text-rose-700">
                        {review.brand}
                      </span>
                      {review.orderCode ? (
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-700">
                          {review.orderCode}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatReviewDate(review.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" />
                      {review.rating}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteId(review.id)}
                      aria-label="Hapus ulasan"
                    >
                      <Trash2 className="size-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-zinc-800">{review.comment}</p>

                {review.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {review.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm text-muted-foreground ring-1 ring-foreground/10">
        <p>
          {data.total === 0
            ? "Tidak ada ulasan"
            : `Halaman ${data.page} dari ${data.pageCount} · ${data.total} ulasan`}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending || data.page <= 1}
            onClick={() => updateFilters(activeBrand, searchValue, data.page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pending || data.page >= data.pageCount}
            onClick={() => updateFilters(activeBrand, searchValue, data.page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </div>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Ulasan</DialogTitle>
            <DialogDescription>
              Masukkan ulasan pelanggan untuk disimpan ke database.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-3.5" onSubmit={handleCreateSubmit}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="rev-name">Nama pelanggan</Label>
                <Input
                  id="rev-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Titan"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rev-phone">No. HP (Masked)</Label>
                <Input
                  id="rev-phone"
                  required
                  value={maskedPhone}
                  onChange={(e) => setMaskedPhone(e.target.value)}
                  placeholder="0821••••352"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="rev-brand">Brand</Label>
                <Input
                  id="rev-brand"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="kopken"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rev-code">Kode pesanan</Label>
                <Input
                  id="rev-code"
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value)}
                  placeholder="KK-2612-J2BM"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rev-rating">Rating</Label>
                <select
                  id="rev-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none"
                >
                  <option value="5">5 Bintang</option>
                  <option value="4">4 Bintang</option>
                  <option value="3">3 Bintang</option>
                  <option value="2">2 Bintang</option>
                  <option value="1">1 Bintang</option>
                </select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rev-tags">Tags (pisahkan dengan koma)</Label>
              <Input
                id="rev-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Harga Hemat, Respon Cepat, Proses Mudah"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rev-comment">Komentar</Label>
              <Textarea
                id="rev-comment"
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="manteppp banget"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus ulasan?</DialogTitle>
            <DialogDescription>
              Tindakan ini tidak dapat dibatalkan. Ulasan akan dihapus dari database.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
