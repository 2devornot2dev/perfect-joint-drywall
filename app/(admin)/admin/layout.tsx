// app/(admin)/admin/layout.tsx

import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      <AdminSidebar />

      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-muted p-6">
        <div className="flex-1 rounded-md bg-white shadow-sm">
          {children}
        </div>
      </main>
    </div>
  );
}