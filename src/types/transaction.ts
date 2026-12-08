export type TransactionStatus = "BELUM_SELESAI" | "SELESAI";

export type TransactionDTO = {
  id: string;
  date: string;
  orderTime: string | null;
  orderCode: string | null;
  status: TransactionStatus;
  brand: string | null;
  outlet: string | null;
  customerName: string | null;
  whatsapp: string | null;
  description: string;
  itemCount: number | null;
  salesAmount: number;
  capitalAmount: number;
  profitAmount: number;
  note: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DashboardSummary = {
  sales: number;
  capital: number;
  profit: number;
  margin: number | null;
  count: number;
};

export type DailySeriesPoint = {
  date: string;
  label: string;
  sales: number;
  capital: number;
  profit: number;
};

export type MonthlyReportRow = {
  year: number;
  month: number;
  label: string;
  sales: number;
  capital: number;
  profit: number;
  margin: number | null;
  count: number;
};

export type PaginatedTransactions = {
  items: TransactionDTO[];
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};
