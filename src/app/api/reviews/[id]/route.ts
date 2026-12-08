import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authenticateTransactionApi, corsPreflight, jsonWithCors } from "@/server/api-auth";
import { serializeReview } from "@/server/reviews";

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const review = await prisma.review.findFirst({
    where: { id, userId: authResult.userId },
  });
  if (!review) {
    return jsonWithCors({ ok: false, error: "Ulasan tidak ditemukan." }, { status: 404 });
  }

  return jsonWithCors({ ok: true, data: serializeReview(review) });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const existing = await prisma.review.findFirst({
    where: { id, userId: authResult.userId },
    select: { id: true },
  });
  if (!existing) {
    return jsonWithCors({ ok: false, error: "Ulasan tidak ditemukan." }, { status: 404 });
  }

  await prisma.review.delete({ where: { id: existing.id } });
  revalidatePath("/reviews");

  return jsonWithCors({ ok: true, id: existing.id });
}
