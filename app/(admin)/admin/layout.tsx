// app/(admin)/admin/layout.tsx

import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-sidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      {/* Mobile: top bar + drawer (hidden on lg+) */}
      <AdminMobileNav />

      {/* Desktop: fixed sidebar (hidden below lg) */}
      <AdminSidebar />

      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-muted p-3 sm:p-4 lg:p-6">
        <div className="flex-1 rounded-md bg-white shadow-sm">{children}</div>
      </main>
    </div>
  );
}