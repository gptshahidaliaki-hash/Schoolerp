import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Clock } from "lucide-react";

const dailyWorkflow = [
  { time: "Before School Year", tasks: ["Admin configures school settings (name, logo, currency, academic year)", "Admin creates classes, sections, and subjects", "Admin registers teachers, students, and parents", "Admin sets up timetable periods and weekly schedule"] },
  { time: "Start of Each Day", tasks: ["Teachers check 'My Schedule' for today's classes and any substitution assignments", "Admin assigns substitute teachers for any absent staff"] },
  { time: "During School Hours", tasks: ["Teachers mark student attendance for each class", "Admin marks staff attendance", "Teachers follow the timetable for their assigned periods"] },
  { time: "After Exams", tasks: ["Teachers enter exam marks for each subject", "System auto-calculates grades and percentages", "Parents view results through Parent Portal"] },
  { time: "Monthly / Termly", tasks: ["Admin manages fee collection and records payments", "Admin generates reports (attendance, academic, financial)", "Admin exports data to Excel/CSV for records"] },
];

export default function WorkflowSection() {
  return (
    <section className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">Daily Workflow Guide</h3>
        <p className="text-muted-foreground">Step-by-step example of how a school uses the system</p>
      </div>

      <div className="space-y-4">
        {dailyWorkflow.map((phase, idx) => (
          <Card key={idx}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                  <Clock className="h-5 w-5 text-primary" />
                </div>
                <CardTitle className="text-lg">{phase.time}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {phase.tasks.map((task, i) => (
                <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                  <span>{task}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
