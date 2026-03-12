import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

export interface ModuleItem {
  number: number;
  title: string;
  purpose: string;
  steps: string[];
  example: string;
  roles: string[];
  icon: LucideIcon;
  route?: string;
}

interface Props {
  modules: ModuleItem[];
}

export default function ModuleGuideSection({ modules }: Props) {
  const navigate = useNavigate();

  return (
    <section className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">Module-by-Module Guide</h3>
        <p className="text-muted-foreground">Detailed instructions for every feature in the system</p>
      </div>

      <div className="space-y-4">
        {modules.map((m) => (
          <Card
            key={m.number}
            className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
            onClick={() => m.route && navigate(m.route)}
          >
            <CardContent className="p-0">
              <div className="flex items-start gap-4 p-6">
                {/* Number */}
                <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground font-bold text-lg">
                  {m.number}
                </div>

                {/* Content */}
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
                      <m.icon className="h-4 w-4 text-primary" />
                    </div>
                    <h4 className="text-lg font-semibold text-foreground">{m.title}</h4>
                    {m.route && (
                      <Badge variant="outline" className="text-xs">{m.route}</Badge>
                    )}
                  </div>

                  {/* Purpose */}
                  <p className="text-muted-foreground">{m.purpose}</p>

                  {/* Steps */}
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">How to use</p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {m.steps.map((s, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Example */}
                  <div className="bg-muted/50 rounded-lg p-3 border border-border">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Example</p>
                    <p className="text-sm text-foreground">{m.example}</p>
                  </div>

                  {/* Roles */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">Access:</span>
                    {m.roles.map((r) => (
                      <Badge key={r} variant="secondary" className="text-xs">{r}</Badge>
                    ))}
                  </div>
                </div>

                {/* Arrow */}
                {m.route && (
                  <div className="flex-shrink-0 self-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
