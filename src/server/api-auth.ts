import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, x-user-id, x-user-email",
};

export function corsPreflight() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export function jsonWithCors(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return NextResponse.json(data, {
    ...init,
    headers,
  });
}

function extractApiKey(request: Request): string | null {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function readJsonFields(request: Request): Promise<{
  userId?: string;
  accountEmail?: string;
}> {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return {};
  }
  try {
    const body = (await request.clone().json()) as Record<string, unknown>;
    const userId =
      typeof body.userId === "string" && body.userId.trim() ? body.userId.trim() : undefined;
    const accountEmail =
      typeof body.accountEmail === "string" && body.accountEmail.trim()
        ? body.accountEmail.trim()
        : typeof body.userEmail === "string" && body.userEmail.trim()
          ? body.userEmail.trim()
          : undefined;
    return { userId, accountEmail };
  } catch {
    return {};
  }
}

async function resolveApiUserId(
  request: Request,
): Promise<{ userId: string } | { error: string }> {
  const { searchParams } = new URL(request.url);
  const bodyFields = await readJsonFields(request);

  const explicitUserId =
    request.headers.get("x-user-id")?.trim() ||
    searchParams.get("userId")?.trim() ||
    bodyFields.userId ||
    process.env.TRANSACTIONS_API_USER_ID?.trim();

  if (explicitUserId) {
    const user = await prisma.user.findUnique({
      where: { id: explicitUserId },
      select: { id: true },
    });
    return user
      ? { userId: user.id }
      : { error: `Akun dengan userId "${explicitUserId}" tidak ditemukan.` };
  }

  const explicitEmail =
    request.headers.get("x-user-email")?.trim() ||
    searchParams.get("accountEmail")?.trim() ||
    searchParams.get("userEmail")?.trim() ||
    bodyFields.accountEmail ||
    process.env.TRANSACTIONS_API_USER_EMAIL?.trim();

  if (explicitEmail) {
    const user = await prisma.user.findUnique({
      where: { email: explicitEmail.toLowerCase() },
      select: { id: true },
    });
    return user
      ? { userId: user.id }
      : { error: `Akun dengan email "${explicitEmail}" tidak ditemukan.` };
  }

  const firstUser = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return firstUser
    ? { userId: firstUser.id }
    : { error: "Belum ada akun user terdaftar di database." };
}

export async function authenticateTransactionApi(
  request: Request,
): Promise<{ ok: true; userId: string } | { ok: false; response: NextResponse }> {
  const expectedKey = process.env.TRANSACTIONS_API_KEY?.trim();
  const providedKey = extractApiKey(request);

  if (providedKey) {
    if (!expectedKey || providedKey !== expectedKey) {
      return {
        ok: false,
        response: jsonWithCors(
          { ok: false, error: "API key tidak valid." },
          { status: 401 },
        ),
      };
    }

    const resolved = await resolveApiUserId(request);
    if ("error" in resolved) {
      return {
        ok: false,
        response: jsonWithCors(
          { ok: false, error: resolved.error },
          { status: 404 },
        ),
      };
    }
    return { ok: true, userId: resolved.userId };
  }

  const session = await auth();
  if (session?.user?.id) {
    return { ok: true, userId: session.user.id };
  }

  return {
    ok: false,
    response: jsonWithCors(
      { ok: false, error: "Unauthorized. Sertakan header x-api-key atau Authorization: Bearer <API_KEY>." },
      { status: 401 },
    ),
  };
}
