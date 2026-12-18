
import Link from "next/link";
import {
  Users,
  HardHat,
  BriefcaseBusiness,
  LayoutDashboard,
  Settings,
  LogOut,
} from "lucide-react";

const navigation = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Clients",
    href: "/admin/clients",
    icon: Users,
  },
  {
    label: "Contractors",
    href: "/admin/contractors",
    icon: HardHat,
  },
  {
    label: "Jobs",
    href: "/admin/jobs",
    icon: BriefcaseBusiness,
  },
];

export async function AdminSidebar() {
  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-white px-4 py-5">
      {/* Header */}
      <div className="mb-10 px-3">
        <h1 className="text-xl font-bold tracking-tight">
          Perfect Joint
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Administration
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Workspace
        </p>

        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="border-t pt-4">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            JD
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              John Doe
            </p>
            <p className="truncate text-xs text-muted-foreground">
              Administrator
            </p>
          </div>

          <button
            type="button"
            className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Settings"
          >
            <Settings className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
