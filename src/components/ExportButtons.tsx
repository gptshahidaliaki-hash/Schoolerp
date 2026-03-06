import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { exportToCSV, exportToExcel } from "@/lib/exportData";

interface ExportButtonsProps {
  data: Record<string, any>[];
  filename: string;
  disabled?: boolean;
}

export function ExportButtons({ data, filename, disabled }: ExportButtonsProps) {
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => exportToExcel(data, filename)}
        disabled={disabled || data.length === 0}
      >
        <Download className="h-4 w-4 mr-1" /> Excel
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => exportToCSV(data, filename)}
        disabled={disabled || data.length === 0}
      >
        <Download className="h-4 w-4 mr-1" /> CSV
      </Button>
    </div>
  );
}
