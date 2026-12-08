"use client";

import { useRouter } from "next/navigation";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { calculateProfit, formatRupiah } from "@/lib/money";
import { APP_TIMEZONE, formatDateOnly, todayUtcDate } from "@/lib/date-range";
import { createTransaction, updateTransaction } from "@/server/transactions";
import {
  transactionSchema,
  type TransactionInput,
} from "@/validations/transaction";
import type { TransactionDTO } from "@/types/transaction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function currentJakartaTime(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function generateOrderCode(brand?: string): string {
  const prefix = (brand ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 3) || "TRX";

  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${yy}${mm}-${suffix}`;
}

export function TransactionForm({
  transaction,
}: {
  transaction?: TransactionDTO;
}) {
  const router = useRouter();
  const form = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema) as Resolver<TransactionInput>,
    defaultValues: {
      date: transaction ? transaction.date.slice(0, 10) : formatDateOnly(todayUtcDate()),
      orderTime: transaction?.orderTime ?? currentJakartaTime(),
      orderCode: transaction?.orderCode ?? "",
      status: transaction?.status ?? "BELUM_SELESAI",
      brand: transaction?.brand ?? "",
      outlet: transaction?.outlet ?? "",
      customerName: transaction?.customerName ?? "",
      whatsapp: transaction?.whatsapp ?? "",
      description: transaction?.description ?? "",
      itemCount: transaction?.itemCount ?? "",
      salesAmount: transaction?.salesAmount ?? 0,
      capitalAmount: transaction?.capitalAmount ?? 0,
      note: transaction?.note ?? "",
    },
  });

  const sales = Number(useWatch({ control: form.control, name: "salesAmount" }) || 0);
  const capital = Number(useWatch({ control: form.control, name: "capitalAmount" }) || 0);
  const brandValue = useWatch({ control: form.control, name: "brand" });
  const profit = Number.isFinite(sales) && Number.isFinite(capital)
    ? calculateProfit(sales, capital)
    : 0;

  async function onSubmit(values: TransactionInput) {
    const result = transaction
      ? await updateTransaction(transaction.id, values)
      : await createTransaction(values);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(
      transaction ? "Transaksi berhasil diperbarui." : "Transaksi berhasil disimpan.",
    );
    router.push("/transactions");
    router.refresh();
  }

  return (
    <Card className="mx-auto max-w-2xl bg-white shadow-none">
      <CardHeader>
        <CardTitle>{transaction ? "Ubah transaksi" : "Tambah transaksi"}</CardTitle>
        <CardDescription>
          Lengkapi detail pesanan, pelanggan, dan nominal. Keuntungan dihitung otomatis dari penjualan dikurangi modal.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-5" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Tanggal"
              htmlFor="date"
              error={form.formState.errors.date?.message}
            >
              <Input id="date" type="date" {...form.register("date")} />
            </Field>
            <Field
              label="Jam pesanan"
              htmlFor="orderTime"
              error={form.formState.errors.orderTime?.message}
            >
              <Input id="orderTime" type="time" {...form.register("orderTime")} />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Kode pesanan"
              htmlFor="orderCode"
              error={form.formState.errors.orderCode?.message}
            >
              <div className="flex gap-2">
                <Input
                  id="orderCode"
                  placeholder="Misalnya KK-2612-J2BM"
                  {...form.register("orderCode")}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() =>
                    form.setValue("orderCode", generateOrderCode(brandValue), {
                      shouldDirty: true,
                    })
                  }
                >
                  <Sparkles className="size-3.5" />
                  Buat
                </Button>
              </div>
            </Field>
            <Field
              label="Status pesanan"
              htmlFor="status"
              error={form.formState.errors.status?.message}
            >
              <select
                id="status"
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                {...form.register("status")}
              >
                <option value="BELUM_SELESAI">Belum Selesai</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Brand / Toko"
              htmlFor="brand"
              error={form.formState.errors.brand?.message}
            >
              <Input
                id="brand"
                placeholder="Misalnya Kopi Kenangan"
                {...form.register("brand")}
              />
            </Field>
            <Field
              label="Outlet / Cabang"
              htmlFor="outlet"
              error={form.formState.errors.outlet?.message}
            >
              <Input
                id="outlet"
                placeholder="Misalnya Ruko Harapan Indah"
                {...form.register("outlet")}
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Nama pelanggan"
              htmlFor="customerName"
              error={form.formState.errors.customerName?.message}
            >
              <Input
                id="customerName"
                placeholder="Misalnya Titan"
                {...form.register("customerName")}
              />
            </Field>
            <Field
              label="Nomor WhatsApp"
              htmlFor="whatsapp"
              error={form.formState.errors.whatsapp?.message}
            >
              <Input
                id="whatsapp"
                type="tel"
                inputMode="tel"
                placeholder="Misalnya 082120292352"
                {...form.register("whatsapp")}
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-[1fr_160px]">
            <Field
              label="Item / Nama transaksi"
              htmlFor="description"
              error={form.formState.errors.description?.message}
            >
              <Input
                id="description"
                placeholder="Misalnya Kopi Kenangan Mantan x3 (Regular)"
                {...form.register("description")}
              />
            </Field>
            <Field
              label="Jumlah item/cup"
              htmlFor="itemCount"
              error={form.formState.errors.itemCount?.message}
            >
              <Input
                id="itemCount"
                type="number"
                min={1}
                step="1"
                inputMode="numeric"
                placeholder="3"
                {...form.register("itemCount")}
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Total penjualan (Rp)"
              htmlFor="salesAmount"
              error={form.formState.errors.salesAmount?.message}
            >
              <Input
                id="salesAmount"
                type="number"
                min={0}
                step="1"
                inputMode="numeric"
                {...form.register("salesAmount")}
              />
            </Field>
            <Field
              label="Total modal (Rp)"
              htmlFor="capitalAmount"
              error={form.formState.errors.capitalAmount?.message}
            >
              <Input
                id="capitalAmount"
                type="number"
                min={0}
                step="1"
                inputMode="numeric"
                {...form.register("capitalAmount")}
              />
            </Field>
          </div>

          <div
            className={cn(
              "rounded-lg border px-3 py-3",
              profit < 0 ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50",
            )}
          >
            <p className="text-xs font-medium text-muted-foreground">
              {profit < 0 ? "Kerugian (otomatis)" : "Keuntungan (otomatis)"}
            </p>
            <p
              className={cn(
                "mt-1 text-lg font-semibold",
                profit < 0 ? "text-rose-700" : "text-emerald-700",
              )}
            >
              {formatRupiah(profit)}
            </p>
          </div>

          <Field
            label="Catatan (opsional)"
            htmlFor="note"
            error={form.formState.errors.note?.message}
          >
            <Textarea
              id="note"
              rows={3}
              placeholder="Keterangan tambahan"
              {...form.register("note")}
            />
          </Field>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/transactions")}
            >
              Batal
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Menyimpan..." : "Simpan transaksi"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
