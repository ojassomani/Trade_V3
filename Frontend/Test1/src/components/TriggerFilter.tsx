import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Filter, CheckCircle2, XCircle } from "lucide-react";

interface TriggerFilterProps {
  selectedDays: string[];
  onDaysChange: (days: string[]) => void;
  triggerCounts: Record<string, number>;
  onExportTrigger?: (days: string) => void;
}

export const TriggerFilter: React.FC<TriggerFilterProps> = ({
  selectedDays,
  onDaysChange,
  triggerCounts,
  onExportTrigger
}) => {
  const dayOptions = ['10', '25', '50', '100'];

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      onDaysChange(selectedDays.filter(d => d !== day));
    } else {
      onDaysChange([...selectedDays, day]);
    }
  };

  const selectAll = () => {
    onDaysChange(dayOptions);
  };

  const clearAll = () => {
    onDaysChange([]);
  };

  const handleExport = (day: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (onExportTrigger) {
      onExportTrigger(day);
    }
  };

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Filter className="h-4 w-4 text-primary" />
          </div>
          <CardTitle className="text-base font-semibold">Filter by Trigger Period</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              onClick={selectAll}
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1.5 text-primary hover:text-primary hover:bg-primary/10"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Select All
            </Button>
            <div className="h-4 w-px bg-border"></div>
            <Button
              onClick={clearAll}
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <XCircle className="h-3.5 w-3.5" />
              Clear All
            </Button>
          </div>
          
          <div className="flex items-center gap-3 flex-wrap">
            {dayOptions.map((day) => (
              <div key={day} className="relative group">
                <button
                  onClick={() => toggleDay(day)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 transition-all duration-200 ${
                    selectedDays.includes(day)
                      ? 'bg-primary/15 text-primary border-primary/50 shadow-sm shadow-primary/20'
                      : 'bg-background/50 hover:bg-accent hover:text-accent-foreground border-border/50 hover:border-border'
                  }`}
                >
                  <span className="font-semibold">{day}D</span>
                  <Badge 
                    variant="secondary" 
                    className={`text-xs font-bold ${
                      selectedDays.includes(day) 
                        ? 'bg-primary/20 text-primary' 
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {triggerCounts[day] || 0}
                  </Badge>
                </button>
                {triggerCounts[day] > 0 && onExportTrigger && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute -top-2 -right-2 h-7 w-7 p-0 rounded-full bg-background border-2 border-border/50 shadow-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary hover:text-primary-foreground hover:border-primary"
                    onClick={(e) => handleExport(day, e)}
                    title={`Export ${day} days trigger data`}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg">
            <Filter className="h-3.5 w-3.5" />
            {selectedDays.length === 0 
              ? 'No filters selected — showing all triggered symbols'
              : `Active filters: ${selectedDays.map(d => d + 'D').join(', ')}`
            }
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
