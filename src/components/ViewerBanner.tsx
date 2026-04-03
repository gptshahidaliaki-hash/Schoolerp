import { Badge } from "@/components/ui/badge";
import { Eye } from "lucide-react";

export function ViewerBanner({ label = "Viewer Mode (Read Only)" }: { label?: string }) {
  return (
    <div className="bg-muted border-b px-4 py-2 flex items-center justify-center gap-2">
      <Eye className="h-4 w-4 text-muted-foreground" />
      <Badge variant="secondary" className="text-xs font-medium">{label}</Badge>
    </div>
  );
}
