import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, CalendarDays, ArrowRight } from "lucide-react";

export default function TimetableSubstituteGuide() {
  return (
    <section className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">Timetable & Substitution Guide</h3>
        <p className="text-muted-foreground">How principals manage schedules and teacher absences</p>
      </div>

      <div className="space-y-4">
        {/* Timetable setup */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              Setting Up the Timetable
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              "Step 1: Go to Timetable → Period Setup. Create all periods (e.g., Period 1: 08:00–08:40).",
              "Step 2: Go to Class Timetable tab. Select a class and section.",
              "Step 3: For each day and period, assign a subject and teacher.",
              "The system prevents conflicts — you cannot assign the same teacher to two classes at the same time.",
              "The weekly grid shows the complete schedule for easy review.",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Substitution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <ArrowRight className="h-5 w-5 text-primary" />
              Managing Teacher Absences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted/50 rounded-lg p-4 border border-border">
              <p className="text-sm font-medium text-foreground mb-2">Example Scenario:</p>
              <p className="text-sm text-muted-foreground">
                Teacher Ahmed is absent today. He teaches Math to Grade 1A during Period 2.
                The Admin assigns Teacher Saad as a substitute for that specific date and period.
              </p>
            </div>
            {[
              "Go to Timetable → Substitution tab",
              "Select the date of absence",
              "Choose the class, section, subject, and period",
              "Select the original teacher (Ahmed) and the substitute teacher (Saad)",
              "Add optional notes (e.g., 'Ahmed is on sick leave')",
              "The substitution applies only for that date — the regular timetable is unchanged",
              "The substitute teacher sees this class in their 'My Schedule' for that day",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Teacher view */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">What Teachers See</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              "Teachers open the 'My Schedule' tab to see today's classes",
              "Regular classes appear from the weekly timetable",
              "Substitution assignments appear with a 'Substitute' badge",
              "Teachers can also view their full Teaching History for auditing",
              "History shows date, class, subject, period, and status (Normal or Substitute)",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
