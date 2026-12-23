import { flexRender, getCoreRowModel, useReactTable, type CellContext, type ColumnDef } from '@tanstack/react-table';
import type { ReactNode } from 'react';

function TableCell({ row, column }: CellContext<ReactNode[], unknown>) {
  return row.original[Number(column.id)];
}

export function Table({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  const columns: ColumnDef<ReactNode[]>[] = heads.map((header, index) => ({
    id: String(index), header, cell: TableCell,
  }));
  const table = useReactTable({ data: rows, columns, autoResetAll: false, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="scroll max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label={`Таблица: ${heads.join(', ')}`}>
      <table>
        <thead>
          {table.getHeaderGroups().map(group => (
            <tr key={group.id}>
              {group.headers.map(header => (
                <th key={header.id} scope="col">{flexRender(header.column.columnDef.header, header.getContext())}</th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map(row => (
            <tr key={row.id}>
              {row.getVisibleCells().map(cell => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={heads.length}>Нет записей для выбранных фильтров</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
