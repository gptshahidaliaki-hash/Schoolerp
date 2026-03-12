import { Button } from "@/components/ui/button";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface GuideHeaderProps {
  schoolName: string;
}

export default function GuideHeader({ schoolName }: GuideHeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="border-b bg-card sticky top-0 z-10">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <GraduationCap className="h-6 w-6 text-primary" />
          <h1 className="text-lg font-semibold text-foreground">{schoolName} — User Guide</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate("/dashboard")}>
          Go to Dashboard
        </Button>
      </div>
    </header>
  );
}
