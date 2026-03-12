import { Card, CardContent } from "@/components/ui/card";
import { Shield, BookOpen, GraduationCap, Users, Settings, UserPlus, PenLine, BarChart3, ArrowRight } from "lucide-react";

const roles = [
  {
    icon: Shield,
    title: "Admin / Principal",
    desc: "Full control over every module. Sets up the school, manages users, creates timetables, assigns substitutions, and views all reports.",
  },
  {
    icon: BookOpen,
    title: "Teacher",
    desc: "Views assigned classes, marks attendance, enters exam marks, and checks their own daily schedule and teaching history.",
  },
  {
    icon: Users,
    title: "Parent",
    desc: "Read-only access to their children's attendance, exam results, and fee status through the Parent Portal.",
  },
];

const flowSteps = [
  { icon: Settings, label: "1. Setup", sub: "School, Classes, Subjects, Periods" },
  { icon: UserPlus, label: "2. Register", sub: "Users, Students, Parents" },
  { icon: PenLine, label: "3. Operate", sub: "Attendance, Exams, Fees, Timetable" },
  { icon: BarChart3, label: "4. Analyze", sub: "Reports, History & Export" },
];

export default function SystemOverviewSection() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">System Overview</h3>
        <p className="text-muted-foreground">How Admin, Teachers, and Parents interact with the system</p>
      </div>

      {/* Role cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {roles.map((r) => (
          <Card key={r.title} className="hover:shadow-md transition-shadow">
            <CardContent className="pt-6 space-y-3 text-center">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10">
                <r.icon className="h-7 w-7 text-primary" />
              </div>
              <p className="font-bold text-foreground text-lg">{r.title}</p>
              <p className="text-sm text-muted-foreground">{r.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Flow */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {flowSteps.map((item, i) => (
          <Card key={i} className="text-center border-2 border-border hover:border-primary/30 transition-colors">
            <CardContent className="pt-6 pb-4 space-y-3">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10">
                <item.icon className="h-7 w-7 text-primary" />
              </div>
              <div>
                <p className="font-bold text-foreground text-lg">{item.label}</p>
                <p className="text-sm text-muted-foreground">{item.sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
