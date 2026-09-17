import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  DollarSign,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

import {
  getAdminPaymentAnalytics,
  getMyRoles,
} from "@/lib/generators.functions";

export const Route = createFileRoute("/_authenticated/admin/payments")({
  component: AdminPaymentsPage,
});

function formatNaira(kobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(kobo || 0) / 100);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-NG").format(value);
}

function formatPercent(value: number | null) {
  if (value === null || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)}%`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function AdminPaymentsPage() {
  const [revenuePeriod, setRevenuePeriod] = useState<7 | 30 | 90>(30);
  const [transactionStatus, setTransactionStatus] = useState("all");
  const [transactionSearch, setTransactionSearch] = useState("");

  const getMyRolesFn = useServerFn(getMyRoles);
  const getAnalyticsFn = useServerFn(getAdminPaymentAnalytics);

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => getMyRolesFn(),
  });

  const analyticsQuery = useQuery({
    queryKey: ["admin", "payment-analytics"],
    queryFn: () => getAnalyticsFn(),
    enabled: rolesQuery.data?.roles?.includes("admin") === true,
  });

  const isAdmin = rolesQuery.data?.roles?.includes("admin") === true;

  const analytics = analyticsQuery.data;

    const filteredRevenue = useMemo(() => {
    if (!analytics?.revenueByDay?.length) return [];

    return analytics.revenueByDay.slice(-revenuePeriod);
  }, [analytics, revenuePeriod]);

  const maxRevenue = useMemo(() => {
    if (!filteredRevenue.length) return 1;

    return Math.max(
      ...filteredRevenue.map((day) => Number(day.revenue_kobo || 0)),
      1,
    );
  }, [filteredRevenue]);

  const filteredTransactions = useMemo(() => {
    if (!analytics?.transactions) return [];

    const search = transactionSearch.trim().toLowerCase();

    return analytics.transactions.filter((transaction) => {
      const matchesStatus =
        transactionStatus === "all" ||
        transaction.status === transactionStatus;

      if (!matchesStatus) return false;

      if (!search) return true;

      return [
        transaction.reference,
        transaction.user_id,
        transaction.tier,
        transaction.billing_cycle,
        transaction.status,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(search),
        );
    });
  }, [analytics, transactionSearch, transactionStatus]);

  if (rolesQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-sm text-muted-foreground">
          Checking administrator access…
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-8 text-center">
            <h1 className="text-xl font-semibold">Access denied</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Administrator access is required to view payment analytics.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (analyticsQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-sm text-muted-foreground">
          Loading payment analytics…
        </div>
      </div>
    );
  }

  if (analyticsQuery.isError || !analytics) {
    return (
      <div className="space-y-6 p-6">
        <Card>
          <CardContent className="p-8">
            <h1 className="text-xl font-semibold">
              Unable to load payment analytics
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {analyticsQuery.error instanceof Error
                ? analyticsQuery.error.message
                : "Something went wrong while loading the payment dashboard."}
            </p>

            <Button
              className="mt-5"
              onClick={() => analyticsQuery.refetch()}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const growthIsPositive =
    analytics.overview.revenueGrowth !== null &&
    analytics.overview.revenueGrowth >= 0;

  return (
    <div className="space-y-8 p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="outline">ADMIN</Badge>
            <span className="text-xs text-muted-foreground">
              PAYMENTS & SUBSCRIPTIONS
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            Revenue & subscriptions
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Monitor Paystack payments, subscription health, revenue and
            recurring revenue across Content Naija AI.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => analyticsQuery.refetch()}
          disabled={analyticsQuery.isFetching}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${
              analyticsQuery.isFetching ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {/* Main metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total revenue"
          value={formatNaira(analytics.overview.totalRevenueKobo)}
          icon={DollarSign}
          description={`${formatNumber(
            analytics.overview.successfulTransactions,
          )} successful payments`}
        />

        <MetricCard
          title="This month"
          value={formatNaira(analytics.overview.monthRevenueKobo)}
          icon={BarChart3}
          description={
            analytics.overview.revenueGrowth === null
              ? "No previous month comparison"
              : `${formatPercent(
                  Math.abs(analytics.overview.revenueGrowth),
                )} ${
                  growthIsPositive ? "increase" : "decrease"
                } vs previous month`
          }
          trend={analytics.overview.revenueGrowth}
        />

        <MetricCard
          title="Active subscriptions"
          value={formatNumber(analytics.subscriptions.active)}
          icon={Users}
          description={`${formatNumber(
            analytics.subscriptions.pro,
          )} Pro · ${formatNumber(
            analytics.subscriptions.agency,
          )} Agency`}
        />

        <MetricCard
          title="Monthly recurring revenue"
          value={formatNaira(analytics.subscriptions.mrrKobo)}
          icon={CreditCard}
          description="Based on active paid subscriptions"
        />
      </div>

      {/* Secondary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Today's revenue"
          value={formatNaira(analytics.overview.todayRevenueKobo)}
          icon={DollarSign}
          compact
        />

        <MetricCard
          title="Average transaction"
          value={formatNaira(analytics.overview.averageTransactionKobo)}
          icon={CreditCard}
          compact
        />

        <MetricCard
          title="Payment success rate"
          value={formatPercent(analytics.overview.paymentSuccessRate)}
          icon={CheckCircle2}
          compact
        />

        <MetricCard
          title="Failed payments"
          value={formatNumber(analytics.overview.failedTransactions)}
          icon={XCircle}
          compact
        />
      </div>

      {/* Revenue chart + subscription distribution */}
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <CardHeader>
  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
    <div>
      <CardTitle>Revenue performance</CardTitle>
      <p className="mt-1 text-sm text-muted-foreground">
        Successful Paystack transactions
      </p>
    </div>

    <div className="flex rounded-lg border bg-muted/30 p-1">
      {[7, 30, 90].map((period) => (
        <Button
          key={period}
          type="button"
          size="sm"
          variant={revenuePeriod === period ? "default" : "ghost"}
          onClick={() =>
            setRevenuePeriod(period as 7 | 30 | 90)
          }
          className="h-8 px-3 text-xs"
        >
          {period}D
        </Button>
      ))}
    </div>
  </div>

  <div className="mt-4 flex justify-end">
    <Badge variant="secondary">
      {formatNaira(
        filteredRevenue.reduce(
          (sum, day) => sum + Number(day.revenue_kobo || 0),
          0,
        ),
      )}
    </Badge>
  </div>
</CardHeader>

          <CardContent>
            <div className="flex h-64 items-end gap-1">
              {filteredRevenue.map((day) => {
                const height =
                  Number(day.revenue_kobo || 0) > 0
                    ? Math.max(
                        (Number(day.revenue_kobo || 0) / maxRevenue) * 100,
                        5,
                      )
                    : 2;

                return (
                  <div
                    key={day.date}
                    className="group relative flex h-full flex-1 items-end"
                    title={`${day.date}: ${formatNaira(
                      Number(day.revenue_kobo || 0),
                    )}`}
                  >
                    <div
                      className="w-full rounded-t bg-primary/80 transition-all group-hover:bg-primary"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex justify-between text-[11px] text-muted-foreground">
              <span>{filteredRevenue[0]?.date}</span>
              <span>{filteredRevenue[filteredRevenue.length - 1]?.date}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription distribution</CardTitle>
            <p className="text-sm text-muted-foreground">
              Current subscriptions by plan
            </p>
          </CardHeader>

          <CardContent className="space-y-5">
            <PlanRow
              name="Free"
              count={analytics.subscriptions.free}
              total={analytics.subscriptions.total}
            />

            <PlanRow
              name="Pro"
              count={analytics.subscriptions.pro}
              total={analytics.subscriptions.total}
            />

            <PlanRow
              name="Agency"
              count={analytics.subscriptions.agency}
              total={analytics.subscriptions.total}
            />

            <Separator />

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Total subscriptions
              </span>
              <span className="font-semibold">
                {formatNumber(analytics.subscriptions.total)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment health + subscription health */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment health</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <StatusRow
              label="Successful"
              value={analytics.payments.success}
              icon={<CheckCircle2 className="h-4 w-4" />}
            />

            <StatusRow
              label="Pending"
              value={analytics.payments.pending}
              icon={<CreditCard className="h-4 w-4" />}
            />

            <StatusRow
              label="Processing"
              value={analytics.payments.processing}
              icon={<RefreshCw className="h-4 w-4" />}
            />

            <StatusRow
              label="Failed"
              value={analytics.payments.failed}
              icon={<XCircle className="h-4 w-4" />}
            />

            <StatusRow
              label="Cancelled"
              value={analytics.payments.cancelled}
              icon={<XCircle className="h-4 w-4" />}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription health</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <StatusRow
              label="Active"
              value={analytics.subscriptions.active}
              icon={<CheckCircle2 className="h-4 w-4" />}
            />

            <StatusRow
              label="Cancelled"
              value={analytics.subscriptions.cancelled}
              icon={<XCircle className="h-4 w-4" />}
            />

            <StatusRow
              label="Past due"
              value={analytics.subscriptions.pastDue}
              icon={<ArrowDownRight className="h-4 w-4" />}
            />

            <StatusRow
              label="Expired"
              value={analytics.subscriptions.expired}
              icon={<XCircle className="h-4 w-4" />}
            />
          </CardContent>
        </Card>
      </div>

      {/* Recent transactions */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Transactions</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Search and filter recent payment activity.
              </p>
            </div>

            <Badge variant="outline">
              {formatNumber(filteredTransactions.length)} records
            </Badge>
          </div>

          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <input
                value={transactionSearch}
                onChange={(event) =>
                  setTransactionSearch(event.target.value)
                }
                placeholder="Search reference, user, plan..."
                className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
            </div>

            <select
              value={transactionStatus}
              onChange={(event) =>
                setTransactionStatus(event.target.value)
              }
              className="h-10 rounded-md border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="all">All statuses</option>
              <option value="success">Successful</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </CardHeader>

        <CardContent>
          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-muted-foreground/50" />

              <p className="mt-3 text-sm font-medium">
                No transactions found
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                Try changing the search or status filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-3 pr-4">Customer</th>
                    <th className="pb-3 pr-4">Reference</th>
                    <th className="pb-3 pr-4">Plan</th>
                    <th className="pb-3 pr-4">Amount</th>
                    <th className="pb-3 pr-4">Cycle</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3">Date</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTransactions.map((transaction) => (
                    <tr
                      key={transaction.id}
                      className="border-b transition-colors last:border-0 hover:bg-muted/30"
                    >
                      <td className="py-4 pr-4">
                        <div className="max-w-[190px]">
                          <p className="truncate font-medium">
                            {transaction.user_id}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            User ID
                          </p>
                        </div>
                      </td>

                      <td className="py-4 pr-4">
                        <span
                          className="block max-w-[190px] truncate font-mono text-xs"
                          title={transaction.reference}
                        >
                          {transaction.reference}
                        </span>
                      </td>

                      <td className="py-4 pr-4">
                        <Badge variant="outline" className="capitalize">
                          {transaction.tier}
                        </Badge>
                      </td>

                      <td className="py-4 pr-4 font-semibold">
                        {formatNaira(transaction.amount_kobo)}
                      </td>

                      <td className="py-4 pr-4 capitalize text-muted-foreground">
                        {transaction.billing_cycle}
                      </td>

                      <td className="py-4 pr-4">
                        <PaymentStatus status={transaction.status} />
                      </td>

                      <td className="whitespace-nowrap py-4 text-muted-foreground">
                        {formatDate(
                          transaction.paid_at ??
                            transaction.processed_at ??
                            transaction.created_at,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-right text-xs text-muted-foreground">
        Analytics generated {formatDate(analytics.generatedAt)}
      </p>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  compact = false,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  description?: string;
  trend?: number | null;
  compact?: boolean;
}) {
  return (
    <Card>
      <CardContent className={compact ? "p-5" : "p-6"}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p
              className={`mt-2 truncate font-bold tracking-tight ${
                compact ? "text-2xl" : "text-3xl"
              }`}
            >
              {value}
            </p>

            {description && (
              <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                {trend !== undefined && trend !== null ? (
                  trend >= 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )
                ) : null}
                <span>{description}</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-muted/40 p-2.5">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PlanRow({
  name,
  count,
  total,
}: {
  name: string;
  count: number;
  total: number;
}) {
  const percentage = total > 0 ? (count / total) * 100 : 0;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground">
          {formatNumber(count)} · {percentage.toFixed(0)}%
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function StatusRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div className="flex items-center gap-3">
        {icon}
        <span className="text-sm">{label}</span>
      </div>

      <span className="font-semibold">{formatNumber(value)}</span>
    </div>
  );
}

function PaymentStatus({ status }: { status: string }) {
  if (status === "success") {
    return (
      <Badge className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        Success
      </Badge>
    );
  }

  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="h-3 w-3" />
        Failed
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="capitalize">
      {status}
    </Badge>
  );
}
