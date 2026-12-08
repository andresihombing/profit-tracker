import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateTransactionApi, corsPreflight, jsonWithCors } from "@/server/api-auth";
import { serializeTransaction } from "@/server/serializers";
import { transactionStatusSchema } from "@/validations/transaction";

const statusBodySchema = z.object({
  status: transactionStatusSchema.optional(),
});

function revalidateFinancePages() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/reports");
}

export async function OPTIONS() {
  return corsPreflight();
}

async function handleStatusUpdate(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const existing = await prisma.transaction.findFirst({
    where: {
      userId: authResult.userId,
      OR: [{ id }, { orderCode: id }],
    },
  });

  if (!existing) {
    return jsonWithCors({ ok: false, error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  let rawBody: unknown = {};
  const text = await request.text();
  if (text.trim()) {
    try {
      rawBody = JSON.parse(text);
    } catch {
      return jsonWithCors({ ok: false, error: "Body JSON tidak valid." }, { status: 400 });
    }
  }

  const parsed = statusBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonWithCors(
      {
        ok: false,
        error: "Status harus 'BELUM_SELESAI' atau 'SELESAI'.",
      },
      { status: 400 },
    );
  }

  const nextStatus =
    parsed.data.status ?? (existing.status === "SELESAI" ? "BELUM_SELESAI" : "SELESAI");

  const updated = await prisma.transaction.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      completedAt:
        nextStatus === "SELESAI" ? (existing.completedAt ?? new Date()) : null,
    },
  });

  revalidateFinancePages();

  return jsonWithCors({
    ok: true,
    data: serializeTransaction(updated),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleStatusUpdate(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleStatusUpdate(request, context);
}
