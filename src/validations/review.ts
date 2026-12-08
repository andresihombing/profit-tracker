import { z } from "zod";

export const reviewSchema = z.object({
  id: z.string().trim().uuid("ID ulasan tidak valid").optional(),
  customerName: z
    .string()
    .trim()
    .min(1, "Nama pelanggan wajib diisi")
    .max(100, "Nama pelanggan maksimal 100 karakter"),
  maskedPhone: z
    .string()
    .trim()
    .min(1, "Nomor telepon wajib diisi")
    .max(30, "Nomor telepon maksimal 30 karakter"),
  brand: z
    .string()
    .trim()
    .min(1, "Brand wajib diisi")
    .max(80, "Brand maksimal 80 karakter"),
  orderCode: z
    .string()
    .trim()
    .max(60, "Kode pesanan maksimal 60 karakter")
    .optional()
    .or(z.literal("")),
  rating: z.coerce
    .number()
    .int("Rating harus bilangan bulat")
    .min(1, "Rating minimal 1")
    .max(5, "Rating maksimal 5"),
  tags: z
    .array(z.string().trim().min(1).max(50))
    .max(20, "Maksimal 20 tag")
    .default([]),
  comment: z
    .string()
    .trim()
    .min(1, "Komentar ulasan wajib diisi")
    .max(2000, "Komentar maksimal 2000 karakter"),
  createdAt: z
    .string()
    .trim()
    .datetime({ offset: true, message: "Format createdAt harus ISO 8601" })
    .optional(),
});

export const bulkReviewSchema = z.object({
  reviews: z.array(reviewSchema).min(1, "Minimal 1 ulasan").max(200, "Maksimal 200 ulasan per request"),
});

export type ReviewInput = z.input<typeof reviewSchema>;
export type ReviewParsed = z.infer<typeof reviewSchema>;
