"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Pencil, Trash2 } from "lucide-react";
import { APP_TIMEZONE, formatLongDate, formatShortDate } from "@/lib/date-range";
import { formatRupiah } from "@/lib/money";
import { deleteTransaction, toggleTransactionStatus } from "@/server/transactions";
import type { PaginatedTransactions } from "@/types/transaction";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

function formatCompletedAt(iso: string): string {
  const d = new Date(iso);
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(":", ".");
  return `${datePart}, ${timePart}`;
}

export function TransactionTable({
  data,
  emptyMessage = "Belum ada transaksi pada periode ini.",
}: {
  data: PaginatedTransactions;
  emptyMessage?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function confirmDelete() {
    if (!deleteId) return;
    const result = await deleteTransaction(deleteId);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Transaksi dihapus.");
    setDeleteId(null);
    router.refresh();
  }

  async function handleToggleStatus(id: string) {
    setTogglingId(id);
    const result = await toggleTransactionStatus(id);
    setTogglingId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Status transaksi diperbarui.");
    router.refresh();
  }

  function goToPage(page: number) {
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(page));
    startTransition(() => {
      router.push(`${window.location.pathname}?${params.toString()}`);
    });
  }

  return (
    <>
      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow className="bg-zinc-50/80">
              <TableHead>Status & Kode</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead>Pelanggan & Outlet</TableHead>
              <TableHead>Pesanan / Deskripsi</TableHead>
              <TableHead className="text-right">Penjualan</TableHead>
              <TableHead className="text-right">Modal</TableHead>
              <TableHead className="text-right">Profit</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-28 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              data.items.map((tx) => {
                const isLoss = tx.profitAmount < 0;
                const isDone = tx.status === "SELESAI";
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                            isDone
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              isDone ? "bg-emerald-600" : "bg-amber-500",
                            )}
                          />
                          {isDone ? "Selesai" : "Belum Selesai"}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {tx.orderCode ? (
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-700">
                              {tx.orderCode}
                            </span>
                          ) : null}
                          {tx.brand ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                              {tx.brand}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="font-medium">
                        {formatShortDate(new Date(tx.date))}
                        {tx.orderTime ? `, ${tx.orderTime.replace(":", ".")}` : ""}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatLongDate(new Date(tx.date))}
                      </div>
                      {isDone && tx.completedAt ? (
                        <div className="mt-1 text-[11px] font-medium text-emerald-700">
                          Selesai {formatCompletedAt(tx.completedAt)}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="align-top">
                      {tx.customerName || tx.whatsapp || tx.outlet ? (
                        <div className="flex flex-col gap-1">
                          {tx.customerName ? (
                            <span className="font-medium">{tx.customerName}</span>
                          ) : null}
                          {tx.whatsapp ? (
                            <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                              WA {tx.whatsapp}
                            </span>
                          ) : null}
                          {tx.outlet ? (
                            <span className="text-xs text-muted-foreground">{tx.outlet}</span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56 align-top">
                      <div className="truncate font-medium" title={tx.description}>
                        {tx.description}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {tx.itemCount != null ? (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-700">
                            {tx.itemCount} item/cup
                          </span>
                        ) : null}
                        {tx.note ? <span className="truncate">{tx.note}</span> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top tabular-nums">
                      {formatRupiah(tx.salesAmount)}
                    </TableCell>
                    <TableCell className="text-right align-top tabular-nums">
                      {formatRupiah(tx.capitalAmount)}
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <div className="flex items-center justify-end gap-2">
                        <span
                          className={cn(
                            "tabular-nums font-medium",
                            isLoss ? "text-rose-600" : "text-emerald-700",
                          )}
                        >
                          {formatRupiah(tx.profitAmount)}
                        </span>
                        {isLoss ? (
                          <Badge variant="destructive">Kerugian</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={togglingId === tx.id}
                          onClick={() => handleToggleStatus(tx.id)}
                          title={isDone ? "Tandai Belum Selesai" : "Tandai Selesai"}
                        >
                          {isDone ? (
                            <>
                              <Clock className="size-3.5" />
                              Belum Selesai
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="size-3.5 text-emerald-600" />
                              Selesai
                            </>
                          )}
                        </Button>
                        <Link
                          href={`/transactions/${tx.id}/edit`}
                          className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}
                          aria-label="Ubah transaksi"
                        >
                          <Pencil className="size-3.5" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteId(tx.id)}
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="size-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
          <p>
            {data.total === 0
              ? "Tidak ada data"
              : `Halaman ${data.page} dari ${data.pageCount} · ${data.total} transaksi`}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pending || data.page <= 1}
              onClick={() => goToPage(data.page - 1)}
            >
              Sebelumnya
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pending || data.page >= data.pageCount}
              onClick={() => goToPage(data.page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus transaksi?</DialogTitle>
            <DialogDescription>
              Tindakan ini tidak dapat dibatalkan. Data penjualan, modal, dan profit akan dihapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
