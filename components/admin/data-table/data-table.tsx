// components/admin/data-table/data-table.tsx
"use client";

import {
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import {
  adminTableFeatures,
  type AdminTableFeatures,
} from "./data-table-features";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableToolbar } from "./data-table-toolbar";

type DataTableProps<TData extends RowData> = {
  columns: ColumnDef<AdminTableFeatures, TData, any>[];
  data: TData[];
  searchPlaceholder?: string;
  emptyState?: React.ReactNode;
  emptyMessage?: string;
  toolbarRight?: React.ReactNode;
  getRowId?: (row: TData) => string;
  selectedRowId?: string | null;
  onRowClick?: (row: TData) => void;
  renderMobileRow?: (row: TData, isSelected: boolean) => React.ReactNode;
  className?: string;
};

export function DataTable<TData extends RowData>({
  columns,
  data,
  searchPlaceholder = "Search…",
  emptyState,
  emptyMessage = "No results found.",
  toolbarRight,
  getRowId,
  selectedRowId,
  onRowClick,
  renderMobileRow,
  className,
}: DataTableProps<TData>) {
  const table = useTable({
    features: adminTableFeatures,
    data,
    columns,
    getRowId,
    globalFilterFn: "includesString",
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  });

  const search = String(table.store.state.globalFilter ?? "");
  const rows = table.getRowModel().rows;

  const emptyContent =
    emptyState && !search ? (
      emptyState
    ) : (
      <div className="py-12 text-center text-sm text-slate-500">
        {search ? `No matches for "${search}".` : emptyMessage}
      </div>
    );

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm",
        className,
      )}
    >
      {/* Toolbar */}
      <div className="shrink-0 border-b border-slate-100 px-4 py-3 sm:px-5">
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => table.setGlobalFilter(value)}
          searchPlaceholder={searchPlaceholder}
          rightSlot={toolbarRight}
        />
      </div>

      {/* Scrollable body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            {emptyContent}
          </div>
        ) : (
          <>
            {renderMobileRow && (
              <div className="divide-y divide-slate-100 md:hidden">
                {rows.map((row) => {
                  const isSelected = selectedRowId === row.id;
                  return (
                    <div
                      key={row.id}
                      role={onRowClick ? "button" : undefined}
                      tabIndex={onRowClick ? 0 : undefined}
                      onClick={
                        onRowClick ? () => onRowClick(row.original) : undefined
                      }
                      onKeyDown={
                        onRowClick
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onRowClick(row.original);
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        "px-4 py-3.5 transition-colors",
                        onRowClick && "cursor-pointer active:bg-slate-50",
                        isSelected && "bg-teal-50/50",
                      )}
                    >
                      {renderMobileRow(row.original, isSelected)}
                    </div>
                  );
                })}
              </div>
            )}

            <div className={cn(renderMobileRow && "hidden md:block")}>
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-slate-50">
                  {table.getHeaderGroups().map((hg) => (
                    <TableRow
                      key={hg.id}
                      className="border-slate-100 hover:bg-transparent"
                    >
                      {hg.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          className="h-10 px-4 text-xs text-slate-500 sm:px-5"
                        >
                          {header.isPlaceholder ? null : (
                            <table.FlexRender header={header} />
                          )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const isSelected = selectedRowId === row.id;
                    return (
                      <TableRow
                        key={row.id}
                        data-state={isSelected ? "selected" : undefined}
                        onClick={
                          onRowClick
                            ? () => onRowClick(row.original)
                            : undefined
                        }
                        className={cn(
                          "border-slate-100 transition-colors hover:bg-slate-50",
                          onRowClick && "cursor-pointer",
                          isSelected && "bg-teal-50/50 hover:bg-teal-50/70",
                        )}
                      >
                        {row.getAllCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className="px-4 py-3.5 sm:px-5"
                          >
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {/* Footer / Pagination */}
      <div className="shrink-0 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:px-5">
        <DataTablePagination table={table} />
      </div>
    </div>
  );
}