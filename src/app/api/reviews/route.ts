import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sanitizeOptionalText, sanitizeText } from "@/lib/sanitize";
import { authenticateTransactionApi, corsPreflight, jsonWithCors } from "@/server/api-auth";
import { getReviewsPage, serializeReview } from "@/server/reviews";
import { bulkReviewSchema, reviewSchema, type ReviewParsed } from "@/validations/review";

function buildReviewRecord(userId: string, item: ReviewParsed) {
  return {
    ...(item.id ? { id: item.id } : {}),
    userId,
    customerName: sanitizeText(item.customerName),
    maskedPhone: sanitizeText(item.maskedPhone),
    brand: sanitizeText(item.brand),
    orderCode: sanitizeOptionalText(item.orderCode),
    rating: item.rating,
    tags: item.tags.map((t) => sanitizeText(t)).filter(Boolean),
    comment: sanitizeText(item.comment),
    ...(item.createdAt ? { createdAt: new Date(item.createdAt) } : {}),
  };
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
  const brand = searchParams.get("brand") ?? undefined;
  const ratingParam = Number(searchParams.get("rating") ?? "0");
  const rating = ratingParam >= 1 && ratingParam <= 5 ? ratingParam : undefined;
  const query = searchParams.get("q") ?? undefined;

  const data = await getReviewsPage(authResult.userId, page, pageSize, {
    brand,
    rating,
    query,
  });

  return jsonWithCors({ ok: true, data });
}

export async function POST(request: Request) {
  const authResult = await authenticateTransactionApi(request);
  if (!authResult.ok) return authResult.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonWithCors({ ok: false, error: "Body JSON tidak valid." }, { status: 400 });
  }

  if (Array.isArray(body.reviews)) {
    const parsedBulk = bulkReviewSchema.safeParse(body);
    if (!parsedBulk.success) {
      return jsonWithCors(
        {
          ok: false,
          error: parsedBulk.error.issues[0]?.message ?? "Data ulasan tidak valid.",
          issues: parsedBulk.error.issues,
        },
        { status: 400 },
      );
    }

    const records = parsedBulk.data.reviews.map((item) =>
      buildReviewRecord(authResult.userId, item),
    );

    const inserted = await prisma.$transaction(
      records.map((data) =>
        data.id
          ? prisma.review.upsert({
              where: { id: data.id },
              create: data,
              update: {
                customerName: data.customerName,
                maskedPhone: data.maskedPhone,
                brand: data.brand,
                orderCode: data.orderCode,
                rating: data.rating,
                tags: data.tags,
                comment: data.comment,
              },
            })
          : prisma.review.create({ data }),
      ),
    );

    revalidatePath("/reviews");
    return jsonWithCors(
      {
        ok: true,
        count: inserted.length,
        data: inserted.map(serializeReview),
      },
      { status: 201 },
    );
  }

  const parsedSingle = reviewSchema.safeParse(body);
  if (!parsedSingle.success) {
    return jsonWithCors(
      {
        ok: false,
        error: parsedSingle.error.issues[0]?.message ?? "Data ulasan tidak valid.",
        issues: parsedSingle.error.issues,
      },
      { status: 400 },
    );
  }

  const data = buildReviewRecord(authResult.userId, parsedSingle.data);
  const created = data.id
    ? await prisma.review.upsert({
        where: { id: data.id },
        create: data,
        update: {
          customerName: data.customerName,
          maskedPhone: data.maskedPhone,
          brand: data.brand,
          orderCode: data.orderCode,
          rating: data.rating,
          tags: data.tags,
          comment: data.comment,
        },
      })
    : await prisma.review.create({ data });

  revalidatePath("/reviews");
  return jsonWithCors(
    {
      ok: true,
      data: serializeReview(created),
    },
    { status: 201 },
  );
}
