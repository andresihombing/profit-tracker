"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sanitizeOptionalText, sanitizeText } from "@/lib/sanitize";
import { requireUser } from "@/server/auth";
import { reviewSchema } from "@/validations/review";

export type ReviewActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function createReview(input: unknown): Promise<ReviewActionResult> {
  const user = await requireUser();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data ulasan tidak valid.",
    };
  }

  const created = await prisma.review.create({
    data: {
      userId: user.id,
      customerName: sanitizeText(parsed.data.customerName),
      maskedPhone: sanitizeText(parsed.data.maskedPhone),
      brand: sanitizeText(parsed.data.brand),
      orderCode: sanitizeOptionalText(parsed.data.orderCode),
      rating: parsed.data.rating,
      tags: parsed.data.tags.map((t) => sanitizeText(t)).filter(Boolean),
      comment: sanitizeText(parsed.data.comment),
    },
  });

  revalidatePath("/reviews");
  return { ok: true, id: created.id };
}

export async function deleteReview(id: string): Promise<ReviewActionResult> {
  const user = await requireUser();
  const existing = await prisma.review.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, error: "Ulasan tidak ditemukan." };
  }

  await prisma.review.delete({ where: { id } });
  revalidatePath("/reviews");
  return { ok: true, id };
}
