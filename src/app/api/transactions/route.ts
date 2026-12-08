import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  APP_TIMEZONE,
  endOfMonth,
  formatDateOnly,
  parseDateOnly,
  startOfMonth,
  todayUtcDate,
} from "@/lib/date-range";
import { calculateProfit } from "@/lib/money";
import { sanitizeOptionalText, sanitizeText } from "@/lib/sanitize";
import { authenticateTransactionApi, corsPreflight, jsonWithCors } from "@/server/api-auth";
import { getTransactionsPage } from "@/server/reports";
import { serializeTransaction } from "@/server/serializers";
import { transactionSchema } from "@/validations/transaction";

function currentJakartaTime(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function revalidateFinancePages() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/reports");
}

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET(request: Request) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? "20") || 20));
  const status = searchParams.get("status") ?? undefined;
  const query = searchParams.get("q") ?? undefined;

  let startDate: Date | undefined;
  let endDate: Date | undefined;

  if (searchParams.get("period") === "current_month") {
    const today = todayUtcDate();
    startDate = startOfMonth(today);
    endDate = endOfMonth(today);
  }

  const startParam = searchParams.get("startDate")?.trim();
  const endParam = searchParams.get("endDate")?.trim();

  if (startParam) {
    const parsed = parseDateOnly(startParam);
    if (!parsed) {
      return jsonWithCors(
        { ok: false, error: "startDate tidak valid. Gunakan format YYYY-MM-DD." },
        { status: 400 },
      );
    }
    startDate = parsed;
  }
  if (endParam) {
    const parsed = parseDateOnly(endParam);
    if (!parsed) {
      return jsonWithCors(
        { ok: false, error: "endDate tidak valid. Gunakan format YYYY-MM-DD." },
        { status: 400 },
      );
    }
    endDate = parsed;
  }

  if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
    return jsonWithCors(
      { ok: false, error: "startDate tidak boleh lebih besar dari endDate." },
      { status: 400 },
    );
  }

  const data = await getTransactionsPage(authResult.userId, page, pageSize, {
    status,
    query,
    startDate,
    endDate,
  });

  return jsonWithCors({
    ok: true,
    data,
  });
}

export async function POST(request: Request) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonWithCors(
      { ok: false, error: "Body JSON tidak valid." },
      { status: 400 },
    );
  }

  const normalizedInput = {
    ...body,
    date:
      typeof body.date === "string" && body.date.trim()
        ? body.date.trim()
        : formatDateOnly(todayUtcDate()),
    orderTime:
      typeof body.orderTime === "string" && body.orderTime.trim()
        ? body.orderTime.trim()
        : currentJakartaTime(),
    capitalAmount: body.capitalAmount ?? 0,
    status: body.status ?? "BELUM_SELESAI",
  };

  const parsed = transactionSchema.safeParse(normalizedInput);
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

  const created = await prisma.transaction.create({
    data: {
      userId: authResult.userId,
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
      completedAt: parsed.data.status === "SELESAI" ? new Date() : null,
    },
  });

  revalidateFinancePages();

  return jsonWithCors(
    {
      ok: true,
      data: serializeTransaction(created),
    },
    { status: 201 },
  );
}
