"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Users,
  HardHat,
  BriefcaseBusiness,
  LayoutDashboard,
  Settings,
  Menu,
  X,
  CircuitBoard,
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
  {
    label: "Billy AI",
    href: "/admin/billy",
    icon: CircuitBoard

  }
];

/**
 * Shared sidebar content, used by both the fixed desktop sidebar
 * and the mobile slide-in drawer.
 */
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col px-4 py-5">
      {/* Header */}
      <div className="mb-10 flex items-start justify-between px-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Perfect Joint</h1>
          <p className="mt-1 text-xs text-muted-background">Administration</p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 -mt-1 rounded-md p-2 transition-colors hover:bg-muted"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted-background">
          Workspace
        </p>

        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground lg:py-2.5 ${
                isActive
                  ? "bg-muted text-foreground"
                  : "text-muted-background"
              }`}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="pt-4">
        <div className="group flex items-center gap-3 rounded-sm bg-slate-200/50 p-2 transition-colors hover:bg-slate-200">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            JD
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">John Doe</p>
            <p className="truncate text-xs text-muted-foreground">
              Administrator
            </p>
          </div>

          <button
            type="button"
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Settings"
          >
            <Settings className="size-4 transition-transform duration-300 ease-in-out group-hover:rotate-90" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Fixed sidebar, visible from the `lg` breakpoint up. */
export function AdminSidebar() {
  return (
    <aside className="hidden h-dvh w-64 shrink-0 border-r bg-primary lg:block">
      <SidebarContent />
    </aside>
  );
}

/** Top bar + slide-in drawer, visible below the `lg` breakpoint. */
export function AdminMobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the drawer whenever the route changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape to close + lock body scroll while open
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-primary px-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="-ml-2 rounded-md p-2 transition-colors hover:bg-muted"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-nav-drawer"
        >
          <Menu className="size-5" />
        </button>

        <span className="text-lg font-bold tracking-tight">Perfect Joint</span>
      </header>

      {/* Backdrop */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Drawer */}
      <aside
        id="mobile-nav-drawer"
        aria-hidden={!open}
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r bg-primary shadow-xl transition-all duration-300 ease-in-out ${
          open ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <SidebarContent onClose={() => setOpen(false)} />
      </aside>
    </div>
  );
}