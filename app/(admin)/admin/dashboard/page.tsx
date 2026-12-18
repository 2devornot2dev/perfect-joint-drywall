"use client";

import {
  Activity,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  DollarSign,
  HardHat,
  Plus,
  Users,
} from "lucide-react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const revenueData = [
  { month: "Jan", revenue: 12500 },
  { month: "Feb", revenue: 18200 },
  { month: "Mar", revenue: 15800 },
  { month: "Apr", revenue: 22400 },
  { month: "May", revenue: 19600 },
  { month: "Jun", revenue: 28500 },
  { month: "Jul", revenue: 24200 },
  { month: "Aug", revenue: 32100 },
  { month: "Sep", revenue: 29800 },
  { month: "Oct", revenue: 38500 },
  { month: "Nov", revenue: 35200 },
  { month: "Dec", revenue: 42800 },
];

const jobStatusData = [
  { name: "Completed", value: 32, color: "#16a34a" },
  { name: "In Progress", value: 18, color: "#2563eb" },
  { name: "Scheduled", value: 12, color: "#d97706" },
  { name: "Quoted", value: 8, color: "#8b5cf6" },
  { name: "Lead", value: 6, color: "#64748b" },
];

const recentJobs = [
  {
    id: "PJ-1024",
    title: "Residential Basement Drywall",
    client: "Michael Thompson",
    location: "Hamilton, ON",
    status: "IN_PROGRESS",
    amount: "$8,450",
  },
  {
    id: "PJ-1023",
    title: "Commercial Office Renovation",
    client: "Northside Developments",
    location: "Burlington, ON",
    status: "SCHEDULED",
    amount: "$14,200",
  },
  {
    id: "PJ-1022",
    title: "Ceiling Repair & Finishing",
    client: "Sarah Mitchell",
    location: "Oakville, ON",
    status: "COMPLETED",
    amount: "$2,800",
  },
  {
    id: "PJ-1021",
    title: "Full Home Drywall Installation",
    client: "James Wilson",
    location: "Hamilton, ON",
    status: "QUOTED",
    amount: "$18,750",
  },
  {
    id: "PJ-1020",
    title: "Garage Drywall & Taping",
    client: "Robert Davis",
    location: "Stoney Creek, ON",
    status: "LEAD",
    amount: "$4,200",
  },
];

const upcomingJobs = [
  {
    date: "18",
    month: "DEC",
    title: "Commercial Office Renovation",
    client: "Northside Developments",
    time: "8:00 AM",
    contractors: 4,
  },
  {
    date: "19",
    month: "DEC",
    title: "Residential Basement Drywall",
    client: "Michael Thompson",
    time: "9:00 AM",
    contractors: 2,
  },
  {
    date: "22",
    month: "DEC",
    title: "Full Home Drywall Installation",
    client: "James Wilson",
    time: "7:30 AM",
    contractors: 3,
  },
];

const stats = [
  {
    label: "Total Clients",
    value: "124",
    change: "+12.5%",
    positive: true,
    description: "vs. last month",
    icon: Users,
    iconColor: "text-blue-600",
    iconBg: "bg-blue-50",
  },
  {
    label: "Contractors",
    value: "28",
    change: "+4.2%",
    positive: true,
    description: "vs. last month",
    icon: HardHat,
    iconColor: "text-orange-600",
    iconBg: "bg-orange-50",
  },
  {
    label: "Active Jobs",
    value: "18",
    change: "+8.3%",
    positive: true,
    description: "vs. last month",
    icon: BriefcaseBusiness,
    iconColor: "text-violet-600",
    iconBg: "bg-violet-50",
  },
  {
    label: "Revenue",
    value: "$42,800",
    change: "+18.6%",
    positive: true,
    description: "vs. last month",
    icon: DollarSign,
    iconColor: "text-emerald-600",
    iconBg: "bg-emerald-50",
  },
];

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    IN_PROGRESS: "bg-blue-50 text-blue-700",
    SCHEDULED: "bg-amber-50 text-amber-700",
    COMPLETED: "bg-green-50 text-green-700",
    QUOTED: "bg-violet-50 text-violet-700",
    LEAD: "bg-slate-100 text-slate-700",
    CANCELLED: "bg-red-50 text-red-700",
  };

  const labels: Record<string, string> = {
    IN_PROGRESS: "In Progress",
    SCHEDULED: "Scheduled",
    COMPLETED: "Completed",
    QUOTED: "Quoted",
    LEAD: "Lead",
    CANCELLED: "Cancelled",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status] ?? "bg-slate-100 text-slate-600"}`}
    >
      {labels[status] ?? status}
    </span>
  );
}

export default function AdminDashboardPage() {
  return (
    <div className="h-full space-y-4 overflow-y-auto p-3 sm:space-y-6 sm:p-5 lg:p-7">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here&apos;s what&apos;s happening with your business.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm text-slate-600 sm:flex-none">
            <CalendarDays className="size-4 shrink-0" />
            December 2026
          </div>

          <button className="flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700">
            <Plus className="size-4" />
            New Job
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                  {stat.label}
                </p>

                <div className={`shrink-0 rounded-lg p-1.5 sm:p-2 ${stat.iconBg}`}>
                  <Icon className={`size-4 sm:size-5 ${stat.iconColor}`} />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1 sm:mt-4">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {stat.value}
                </h2>

                <span className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <ArrowUpRight className="size-3.5" />
                  {stat.change}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-400">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        {/* Revenue Chart */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-2">
          <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6">
            <div>
              <h3 className="font-semibold text-slate-900">
                Revenue Overview
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Monthly revenue generated from jobs
              </p>
            </div>

            <span className="shrink-0 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
              This year
            </span>
          </div>

          <div className="mb-5">
            <p className="text-2xl font-bold text-slate-900 sm:text-3xl">
              $42,800
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
              <ArrowUpRight className="size-3.5" />
              18.6% compared to last month
            </p>
          </div>

          <div className="h-[220px] w-full sm:h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="revenueGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#0f766e"
                      stopOpacity={0.2}
                    />
                    <stop
                      offset="100%"
                      stopColor="#0f766e"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                  dy={10}
                  interval="preserveStartEnd"
                  minTickGap={12}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(value) => `$${value / 1000}k`}
                />

                <Tooltip
                  formatter={(value) => [
                    `$${Number(value).toLocaleString("en-CA")}`,
                    "Revenue",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  fill="url(#revenueGradient)"
                  activeDot={{ r: 5, fill: "#0f766e" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Job Status Chart */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <h3 className="font-semibold text-slate-900">
              Job Breakdown
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Jobs by current status
            </p>
          </div>

          <div className="relative mt-3 h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={jobStatusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                >
                  {jobStatusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-slate-900">
                76
              </span>
              <span className="text-xs text-slate-400">
                Total Jobs
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-3">
            {jobStatusData.map((status) => (
              <div
                key={status.name}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: status.color }}
                  />
                  <span className="text-slate-600">{status.name}</span>
                </div>

                <span className="font-semibold text-slate-900">
                  {status.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Jobs and Upcoming Schedule */}
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        {/* Recent Jobs */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h3 className="font-semibold text-slate-900">
                Recent Jobs
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Latest updates across your projects
              </p>
            </div>

            <button className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-900">
              View all
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium sm:px-5">Job</th>
                  {/* Client is shown under the job title on mobile */}
                  <th className="hidden px-5 py-3 font-medium sm:table-cell">
                    Client
                  </th>
                  <th className="px-3 py-3 font-medium sm:px-5">Status</th>
                  <th className="px-4 py-3 text-right font-medium sm:px-5">
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {recentJobs.map((job) => (
                  <tr
                    key={job.id}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-4 sm:px-5">
                      <p className="font-medium text-slate-900">
                        {job.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 sm:hidden">
                        {job.client}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {job.id} · {job.location}
                      </p>
                    </td>

                    <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 sm:table-cell">
                      {job.client}
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 sm:px-5">
                      <StatusBadge status={job.status} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-slate-900 sm:px-5">
                      {job.amount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Schedule */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h3 className="font-semibold text-slate-900">
                Upcoming Jobs
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Your upcoming work schedule
              </p>
            </div>

            <CalendarDays className="size-5 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100">
            {upcomingJobs.map((job) => (
              <div
                key={job.title}
                className="flex gap-3 p-4 transition-colors hover:bg-slate-50"
              >
                <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-100">
                  <span className="text-lg font-bold leading-none text-slate-900">
                    {job.date}
                  </span>
                  <span className="mt-1 text-[9px] font-semibold text-slate-500">
                    {job.month}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {job.title}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {job.client}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock3 className="size-3" />
                      {job.time}
                    </span>

                    <span className="flex items-center gap-1">
                      <HardHat className="size-3" />
                      {job.contractors} contractors
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 p-4">
            <button className="w-full rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50">
              View schedule
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Summary */}
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="flex items-center gap-3 rounded-xl border bg-white p-4">
          <div className="rounded-lg bg-green-50 p-2.5">
            <CheckCircle2 className="size-5 text-green-600" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900">32</p>
            <p className="text-xs text-slate-500">Jobs completed</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border bg-white p-4">
          <div className="rounded-lg bg-blue-50 p-2.5">
            <Activity className="size-5 text-blue-600" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900">18</p>
            <p className="text-xs text-slate-500">Jobs in progress</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border bg-white p-4">
          <div className="rounded-lg bg-amber-50 p-2.5">
            <Clock3 className="size-5 text-amber-600" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900">$18,750</p>
            <p className="text-xs text-slate-500">Outstanding quotes</p>
          </div>
        </div>
      </div>
    </div>
  );
}
