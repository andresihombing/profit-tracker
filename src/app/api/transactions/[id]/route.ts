import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatDateOnly, parseDateOnly } from "@/lib/date-range";
import { calculateProfit, decimalToNumber } from "@/lib/money";
import { sanitizeOptionalText, sanitizeText } from "@/lib/sanitize";
import { authenticateTransactionApi, corsPreflight, jsonWithCors } from "@/server/api-auth";
import { serializeTransaction } from "@/server/serializers";
import { transactionSchema } from "@/validations/transaction";

function revalidateFinancePages() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/reports");
}

async function findOwnedTransaction(userId: string, idOrCode: string) {
  return prisma.transaction.findFirst({
    where: {
      userId,
      OR: [{ id: idOrCode }, { orderCode: idOrCode }],
    },
  });
}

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
  const existing = await findOwnedTransaction(authResult.userId, id);
  if (!existing) {
    return jsonWithCors({ ok: false, error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  return jsonWithCors({ ok: true, data: serializeTransaction(existing) });
}

async function handleUpdate(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const existing = await findOwnedTransaction(authResult.userId, id);
  if (!existing) {
    return jsonWithCors({ ok: false, error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonWithCors({ ok: false, error: "Body JSON tidak valid." }, { status: 400 });
  }

  const merged = {
    date: body.date ?? formatDateOnly(existing.date),
    orderTime: body.orderTime !== undefined ? body.orderTime : (existing.orderTime ?? ""),
    orderCode: body.orderCode !== undefined ? body.orderCode : (existing.orderCode ?? ""),
    status: body.status ?? existing.status,
    brand: body.brand !== undefined ? body.brand : (existing.brand ?? ""),
    outlet: body.outlet !== undefined ? body.outlet : (existing.outlet ?? ""),
    customerName:
      body.customerName !== undefined ? body.customerName : (existing.customerName ?? ""),
    whatsapp: body.whatsapp !== undefined ? body.whatsapp : (existing.whatsapp ?? ""),
    description: body.description ?? existing.description,
    itemCount:
      body.itemCount !== undefined ? (body.itemCount ?? "") : (existing.itemCount ?? ""),
    salesAmount: body.salesAmount ?? decimalToNumber(existing.salesAmount),
    capitalAmount: body.capitalAmount ?? decimalToNumber(existing.capitalAmount),
    note: body.note !== undefined ? body.note : (existing.note ?? ""),
  };

  const parsed = transactionSchema.safeParse(merged);
  if (!parsed.success) {
    return jsonWithCors(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const date = parseDateOnly(parsed.data.date);
  if (!date) {
    return jsonWithCors({ ok: false, error: "Tanggal tidak valid." }, { status: 400 });
  }

  const profitAmount = new Prisma.Decimal(
    calculateProfit(parsed.data.salesAmount, parsed.data.capitalAmount).toFixed(2),
  );

  const completedAt =
    parsed.data.status === "SELESAI" ? (existing.completedAt ?? new Date()) : null;

  const updated = await prisma.transaction.update({
    where: { id: existing.id },
    data: {
      date,
      orderTime: sanitizeOptionalText(parsed.data.orderTime),
      orderCode: sanitizeOptionalText(parsed.data.orderCode),
      status: parsed.data.status,
      brand: sanitizeOptionalText(parsed.data.brand),
      outlet: sanitizeOptionalText(parsed.data.outlet),
      customerName: sanitizeOptionalText(parsed.data.customerName),
      whatsapp: sanitizeOptionalText(parsed.data.whatsapp),
      description: sanitizeText(parsed.data.description),
      itemCount: parsed.data.itemCount ?? null,
      salesAmount: parsed.data.salesAmount,
      capitalAmount: parsed.data.capitalAmount,
      profitAmount,
      note: sanitizeOptionalText(parsed.data.note),
      completedAt,
    },
  });

  revalidateFinancePages();

  return jsonWithCors({ ok: true, data: serializeTransaction(updated) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleUpdate(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleUpdate(request, context);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const existing = await findOwnedTransaction(authResult.userId, id);
  if (!existing) {
    return jsonWithCors({ ok: false, error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  await prisma.transaction.delete({ where: { id: existing.id } });
  revalidateFinancePages();

  return jsonWithCors({ ok: true, id: existing.id });
}
