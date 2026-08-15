import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";

interface DataTableProps {
  title: string;
  data: Record<string, any>[];
  showTriggerChange?: boolean;
  onSymbolClick?: (symbol: string) => void;
  icon?: React.ReactNode;
}

export const DataTable: React.FC<DataTableProps> = ({ 
  title, 
  data, 
  showTriggerChange = false, 
  onSymbolClick,
  icon
}) => {
  const [sortField, setSortField] = useState<string>('SYMBOL');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const getTriggerBadgeStyle = (trigger: string) => {
    if (trigger === 'buy') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30';
    if (trigger === 'sell') return 'bg-rose-500/20 text-rose-400 border-rose-500/30 hover:bg-rose-500/30';
    return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
  };

  const formatPrice = (price: number | string) => {
    if (typeof price === 'string') return price;
    return price?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00';
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const sortedData = useMemo(() => {
    if (!data) return [];
    return [...data].sort((a, b) => {
      const aVal = a[sortField] ?? '';
      const bVal = b[sortField] ?? '';
      const comparison = typeof aVal === 'number' && typeof bVal === 'number'
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal));
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [data, sortField, sortDirection]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(start, start + itemsPerPage);
  }, [sortedData, currentPage]);

  const totalPages = Math.ceil((data?.length || 0) / itemsPerPage);

  const renderTriggerChange = (row: any, days: string) => {
    const prevTrigger = row[`Trigger_${days}Days_prev`];
    const todayTrigger = row[`Trigger_${days}Days_today`];
    
    if (!todayTrigger || todayTrigger === 'nan') return <span className="text-muted-foreground text-xs">-</span>;
    
    if (showTriggerChange && prevTrigger && prevTrigger !== todayTrigger && prevTrigger !== 'nan') {
      return (
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-xs px-2 py-0.5 font-medium bg-amber-500/10 text-amber-400 border-amber-500/30">
            <span className="opacity-60">{prevTrigger}</span>
            <span className="mx-1">→</span>
            <span className="font-semibold">{todayTrigger}</span>
          </Badge>
        </div>
      );
    }
    
    return (
      <Badge variant="outline" className={`text-xs font-semibold uppercase tracking-wide px-2.5 py-0.5 ${getTriggerBadgeStyle(todayTrigger)}`}>
        {todayTrigger === 'buy' && <TrendingUp className="w-3 h-3 mr-1" />}
        {todayTrigger === 'sell' && <TrendingDown className="w-3 h-3 mr-1" />}
        {todayTrigger}
      </Badge>
    );
  };

  const renderEmaValue = (row: any, days: string) => {
    const emaValue = row[`EMA_${days}Days_today`] || row[`EMA_${days}Days`];
    if (!emaValue || emaValue === 'nan') return <span className="text-muted-foreground text-xs">-</span>;
    
    return (
      <span className="text-sm font-mono tabular-nums text-foreground/80">
        ₹{formatPrice(emaValue)}
      </span>
    );
  };

  const SortableHeader = ({ field, children }: { field: string; children: React.ReactNode }) => (
    <th 
      className="text-left p-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground cursor-pointer hover:text-foreground transition-colors group"
      onClick={() => handleSort(field)}
    >
      <div className="flex items-center gap-1.5">
        {children}
        <span className="opacity-0 group-hover:opacity-100 transition-opacity">
          {sortField === field ? (
            sortDirection === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
          ) : (
            <ArrowUpDown className="w-3 h-3" />
          )}
        </span>
      </div>
    </th>
  );

  if (!data || data.length === 0) {
    return (
      <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">{icon}{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
              <ArrowUpDown className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <p className="text-muted-foreground">No data available</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    return dateStr;
  };

  return (
    <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
      <CardHeader className="border-b border-border/50 bg-card/30">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              {icon}
            </div>
            <div>
              <span className="font-semibold">{title}</span>
              <p className="text-xs text-muted-foreground font-normal mt-0.5">
                Showing {paginatedData.length} of {data.length} symbols
              </p>
            </div>
          </div>
          <Badge variant="secondary" className="text-sm px-3 py-1 bg-primary/10 text-primary border-primary/20">
            {data.length.toLocaleString()} total
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full border-collapse data-table">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <SortableHeader field="SYMBOL">Symbol</SortableHeader>
                <SortableHeader field="DATE1_today">Date</SortableHeader>
                <SortableHeader field="AVG_PRICE_today">Price</SortableHeader>
                <SortableHeader field="EMA_10Days_today">Signal 1.00</SortableHeader>
                <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">10D</th>
                <SortableHeader field="EMA_25Days_today">Signal 2.50</SortableHeader>
                <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">25D</th>
                <SortableHeader field="EMA_50Days_today">Signal 5.00</SortableHeader>
                <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">50D</th>
                <SortableHeader field="EMA_100Days_today">Signal 10.00</SortableHeader>
                <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">100D</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((row, index) => (
                <tr 
                  key={index} 
                  className="border-b border-border/30 hover:bg-primary/5 transition-colors duration-150"
                  style={{ animationDelay: `${index * 20}ms` }}
                >
                  <td className="p-3">
                    <button
                      onClick={() => onSymbolClick?.(row.SYMBOL)}
                      className="font-semibold text-primary hover:text-primary/80 hover:underline underline-offset-2 transition-colors"
                    >
                      {row.SYMBOL}
                    </button>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground font-mono">
                    {formatDate(row.Date || row.DATE1_today)}
                  </td>
                  <td className="p-3 font-mono font-semibold tabular-nums text-foreground">
                    ₹{formatPrice(row.AVG_PRICE_today || row.AVG_PRICE)}
                  </td>
                  
                  <td className="p-3">{renderEmaValue(row, '10')}</td>
                  <td className="p-3">{renderTriggerChange(row, '10')}</td>
                  
                  <td className="p-3">{renderEmaValue(row, '25')}</td>
                  <td className="p-3">{renderTriggerChange(row, '25')}</td>
                  
                  <td className="p-3">{renderEmaValue(row, '50')}</td>
                  <td className="p-3">{renderTriggerChange(row, '50')}</td>
                  
                  <td className="p-3">{renderEmaValue(row, '100')}</td>
                  <td className="p-3">{renderTriggerChange(row, '100')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border/50 bg-muted/20">
            <p className="text-sm text-muted-foreground">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <div className="flex gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={currentPage === pageNum ? "default" : "ghost"}
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                      className="h-8 w-8 p-0"
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-8"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
