// app/(admin)/admin/layout.tsx
import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-sidebar";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      {/* Mobile: top bar + drawer (hidden on lg+) */}
      <AdminMobileNav />

      {/* Desktop: fixed sidebar (hidden below lg) */}
      <AdminSidebar />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted p-3 sm:p-4 lg:p-6">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md bg-white shadow-sm">
          {children}
        </div>
      </main>
    </div>
  );
}