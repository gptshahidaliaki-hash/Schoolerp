import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Shield, BookOpen, GraduationCap, Users } from "lucide-react";

const roleAccess = [
  {
    role: "Admin / Principal",
    icon: Shield,
    badge: "Full Access",
    access: [
      "All modules — complete read/write control",
      "School Settings and theme configuration",
      "User management (create, edit, delete users)",
      "Class, section, and subject management",
      "Timetable setup and teacher substitution",
      "Student registration and bulk import",
      "Attendance marking (students & staff)",
      "Exam creation and mark entry",
      "Fee management and payment tracking",
      "All reports and data export",
      "Teaching history for all teachers",
    ],
  },
  {
    role: "Teacher",
    icon: BookOpen,
    badge: "Limited Access",
    access: [
      "View assigned classes and subjects",
      "Mark student attendance",
      "Enter exam marks for assigned subjects",
      "View own daily schedule (My Schedule)",
      "See substitution assignments",
      "View own teaching history",
    ],
  },
  {
    role: "Parent",
    icon: Users,
    badge: "View Only",
    access: [
      "View children's attendance records",
      "Check exam results and grades",
      "Monitor fee payment status",
      "All data is read-only",
    ],
  },
];

export default function RoleAccessSection() {
  return (
    <section className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-foreground">User Roles & Permissions</h3>
        <p className="text-muted-foreground">Each role has specific access levels in the system</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {roleAccess.map((r) => (
          <Card key={r.role} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <r.icon className="h-5 w-5 text-primary" />
                  </div>
                  <CardTitle className="text-lg">{r.role}</CardTitle>
                </div>
                <Badge variant="secondary">{r.badge}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {r.access.map((item, i) => (
                <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
