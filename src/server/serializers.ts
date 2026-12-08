import type { Transaction } from "@prisma/client";
import { decimalToNumber } from "@/lib/money";
import type { TransactionDTO, TransactionStatus } from "@/types/transaction";

export function serializeTransaction(tx: Transaction): TransactionDTO {
  const status: TransactionStatus =
    tx.status === "SELESAI" ? "SELESAI" : "BELUM_SELESAI";

  return {
    id: tx.id,
    date: tx.date.toISOString(),
    orderTime: tx.orderTime,
    orderCode: tx.orderCode,
    status,
    brand: tx.brand,
    outlet: tx.outlet,
    customerName: tx.customerName,
    whatsapp: tx.whatsapp,
    description: tx.description,
    itemCount: tx.itemCount,
    salesAmount: decimalToNumber(tx.salesAmount),
    capitalAmount: decimalToNumber(tx.capitalAmount),
    profitAmount: decimalToNumber(tx.profitAmount),
    note: tx.note,
    completedAt: tx.completedAt ? tx.completedAt.toISOString() : null,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}
