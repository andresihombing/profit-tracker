"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Counts = {
  all: number;
  pending: number;
  done: number;
};

export function TransactionFilters({
  status,
  query,
  counts,
}: {
  status: string;
  query: string;
  counts: Counts;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(query);

  function updateParams(nextStatus: string, nextQuery: string) {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/transactions?${qs}` : "/transactions");
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParams(status, searchValue);
  }

  const tabs = [
    { key: "ALL", label: `Semua (${counts.all})` },
    { key: "BELUM_SELESAI", label: `Belum Selesai (${counts.pending})` },
    { key: "SELESAI", label: `Selesai (${counts.done})` },
  ];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="inline-flex w-fit rounded-xl bg-zinc-100 p-1">
        {tabs.map((tab) => {
          const active = status === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              disabled={pending}
              onClick={() => updateParams(tab.key, searchValue)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-white text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Cari nama, WA, kode, outlet..."
            className="pl-8"
          />
        </form>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
        >
          <RefreshCw className={cn("size-3.5", pending && "animate-spin")} />
          Muat Ulang
        </Button>
      </div>
    </div>
  );
}
