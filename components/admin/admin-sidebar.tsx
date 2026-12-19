"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BriefcaseBusiness,
  CircuitBoard,
  HardHat,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";

import { authClient } from "@/lib/auth/auth-client";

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
    icon: CircuitBoard,
  },
];

function getInitials(name?: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRole(role?: string) {
  if (role === "ADMIN") return "Administrator";
  if (role === "CONTRACTOR") return "Contractor";
  if (role === "CLIENT") return "Client";
  return null;
}

/**
 * Shared sidebar content, used by both the fixed desktop sidebar
 * and the mobile slide-in drawer.
 */
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user;
  const roleLabel = formatRole(
    (user as { role?: string } | undefined)?.role,
  );
  const displayName = user?.name?.trim() || user?.email || "Account";
  const subtitle = roleLabel || user?.email || "";

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);

    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          onClose?.();
          router.push("/login"); // swap if your sign-in route differs (e.g. /sign-in)
          router.refresh();
        },
        onError: () => {
          setSigningOut(false);
        },
      },
    });
  };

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

      {/* Bottom User Card (Better Auth) */}
      <div className="pt-4">
        <div className="space-y-2 rounded-xl bg-white/95 p-2.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                getInitials(user?.name || user?.email)
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {isPending ? "Loading…" : displayName}
              </p>
              {!isPending && subtitle && (
                <p className="truncate text-xs text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut || isPending}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
          >
            {signingOut ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Signing out…
              </>
            ) : (
              <>
                <LogOut className="size-3.5" />
                Sign out
              </>
            )}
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