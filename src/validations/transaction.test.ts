import { describe, expect, it } from "vitest";
import { transactionSchema } from "@/validations/transaction";

describe("transactionSchema", () => {
  it("menerima payload valid", () => {
    const parsed = transactionSchema.safeParse({
      date: "2026-09-06",
      description: "Penjualan harian",
      salesAmount: "1000000",
      capitalAmount: "600000",
      note: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("menerima payload valid dengan detail pesanan lengkap", () => {
    const parsed = transactionSchema.safeParse({
      date: "2026-12-07",
      orderTime: "14:06",
      orderCode: "KK-2612-J2BM",
      status: "SELESAI",
      brand: "Kopi Kenangan",
      outlet: "Ruko Harapan Indah",
      customerName: "Titan",
      whatsapp: "082120292352",
      description: "Kopi Kenangan Mantan x3 (Regular)",
      itemCount: "3",
      salesAmount: "39000",
      capitalAmount: "20000",
      note: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.itemCount).toBe(3);
      expect(parsed.data.status).toBe("SELESAI");
    }
  });

  it("menolak penjualan negatif", () => {
    const parsed = transactionSchema.safeParse({
      date: "2026-09-06",
      description: "Salah",
      salesAmount: -1,
      capitalAmount: 0,
    });
    expect(parsed.success).toBe(false);
  });

  it("menolak deskripsi kosong", () => {
    const parsed = transactionSchema.safeParse({
      date: "2026-09-06",
      description: "   ",
      salesAmount: 1,
      capitalAmount: 1,
    });
    expect(parsed.success).toBe(false);
  });
});
