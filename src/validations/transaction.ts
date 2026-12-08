import { z } from "zod";

const moneyField = (label: string) =>
  z.coerce
    .number()
    .finite(`${label} tidak valid`)
    .min(0, `${label} tidak boleh negatif`)
    .max(1_000_000_000_000, `${label} terlalu besar`);

const optionalShortText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .or(z.literal(""));

export const transactionStatusSchema = z.enum(["BELUM_SELESAI", "SELESAI"]);

export const transactionSchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  orderTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Jam pesanan tidak valid")
    .optional()
    .or(z.literal("")),
  orderCode: optionalShortText("Kode pesanan", 60),
  status: transactionStatusSchema.default("BELUM_SELESAI"),
  brand: optionalShortText("Brand / Toko", 100),
  outlet: optionalShortText("Outlet", 120),
  customerName: optionalShortText("Nama pelanggan", 100),
  whatsapp: optionalShortText("Nomor WhatsApp", 30),
  description: z
    .string()
    .trim()
    .min(1, "Nama transaksi / item pesanan wajib diisi")
    .max(200, "Nama transaksi maksimal 200 karakter"),
  itemCount: z
    .union([
      z.literal(""),
      z.coerce
        .number()
        .int("Jumlah item harus bilangan bulat")
        .min(1, "Jumlah item minimal 1")
        .max(100_000, "Jumlah item terlalu besar"),
    ])
    .optional()
    .transform((val) => (val === "" || val === undefined ? undefined : val)),
  salesAmount: moneyField("Penjualan"),
  capitalAmount: moneyField("Modal"),
  note: z
    .string()
    .trim()
    .max(1000, "Catatan maksimal 1000 karakter")
    .optional()
    .or(z.literal("")),
});

export type TransactionInput = z.input<typeof transactionSchema>;
export type TransactionParsed = z.infer<typeof transactionSchema>;
