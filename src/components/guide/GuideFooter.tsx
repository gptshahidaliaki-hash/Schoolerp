import { Button } from "@/components/ui/button";
import { Monitor, Settings, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function GuideFooter() {
  const navigate = useNavigate();
  return (
    <section className="text-center py-8 space-y-4">
      <Star className="h-8 w-8 text-primary mx-auto" />
      <h3 className="text-2xl font-bold text-foreground">Ready to Get Started?</h3>
      <p className="text-muted-foreground max-w-lg mx-auto">
        Begin by configuring your school settings, then add classes and students. The system will guide you through each step.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button onClick={() => navigate("/dashboard")}>
          <Monitor className="mr-2 h-4 w-4" />
          Go to Dashboard
        </Button>
        <Button variant="outline" onClick={() => navigate("/settings")}>
          <Settings className="mr-2 h-4 w-4" />
          Open Settings
        </Button>
      </div>
    </section>
  );
}
