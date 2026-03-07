import { useAuth } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft, GraduationCap, Users, BookOpen, UserCheck, Settings,
  Library, ClipboardCheck, FileText, DollarSign, BarChart3, Upload,
  ArrowRight, CheckCircle2, Monitor, Shield, Download, Eye,
  LogIn, UserPlus, Search, PenLine, Printer, ChevronRight,
  Layers, CalendarDays, CircleDot, Workflow, Star
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const steps = [
  {
    number: 1,
    title: "Login to System",
    description: "Open the application and sign in with your admin credentials. Each user role (Admin, Teacher, Student, Parent) has different access levels.",
    icon: LogIn,
    color: "bg-primary/10 text-primary",
    details: [
      "Go to the login page",
      "Enter your email and password",
      "You will be redirected to the Dashboard based on your role"
    ]
  },
  {
    number: 2,
    title: "Setup School Settings",
    description: "Configure your school name, contact details, language, currency, academic year, and theme from the Settings page.",
    icon: Settings,
    color: "bg-primary/10 text-primary",
    route: "/settings",
    details: [
      "Set your school name and logo",
      "Add phone, email, and address",
      "Choose language (Arabic/English) and currency",
      "Select academic year and theme"
    ]
  },
  {
    number: 3,
    title: "Manage Users & Roles",
    description: "Create accounts for teachers, students, and parents. Assign roles to control what each user can see and do.",
    icon: UserCheck,
    color: "bg-primary/10 text-primary",
    route: "/users",
    details: [
      "Add new users (teachers, staff)",
      "Assign roles: Admin, Teacher, Student, Parent",
      "Each role has specific permissions"
    ]
  },
  {
    number: 4,
    title: "Create Classes & Sections",
    description: "Set up your school's class structure. Create classes (e.g., Grade 1, Grade 2) and divide them into sections (A, B, C).",
    icon: Layers,
    color: "bg-primary/10 text-primary",
    route: "/classes",
    details: [
      "Add classes like Grade 1, Grade 2, etc.",
      "Create sections within each class",
      "Set gender type for each class/section"
    ]
  },
  {
    number: 5,
    title: "Add Subjects & Assign Teachers",
    description: "Create subjects for each class and assign teachers to them.",
    icon: Library,
    color: "bg-primary/10 text-primary",
    route: "/subjects",
    details: [
      "Add subjects like Math, Science, English",
      "Link subjects to specific classes",
      "Assign teachers to subjects"
    ]
  },
  {
    number: 6,
    title: "Register Students",
    description: "Add students one by one or import them in bulk using Excel/CSV files.",
    icon: GraduationCap,
    color: "bg-primary/10 text-primary",
    route: "/students",
    details: [
      "Add students manually with full details",
      "Or use Import to upload Excel/CSV file",
      "Assign students to classes and sections",
      "Link students to parent accounts"
    ]
  },
  {
    number: 7,
    title: "Track Attendance",
    description: "Mark daily attendance for students and staff. View monthly summaries and attendance percentages.",
    icon: ClipboardCheck,
    color: "bg-primary/10 text-primary",
    route: "/attendance",
    details: [
      "Select class and date",
      "Mark Present, Absent, or Late",
      "View attendance reports by month",
      "Export attendance data"
    ]
  },
  {
    number: 8,
    title: "Manage Exams & Results",
    description: "Create exams, enter marks for each subject, and generate report cards with grades and percentages.",
    icon: FileText,
    color: "bg-primary/10 text-primary",
    route: "/exams",
    details: [
      "Create exams (Midterm, Final, etc.)",
      "Add subjects to each exam",
      "Enter student marks",
      "Auto-calculate grades and percentages"
    ]
  },
  {
    number: 9,
    title: "Fees & Payments",
    description: "Set up fee structures, track payments, and monitor outstanding balances for each student.",
    icon: DollarSign,
    color: "bg-primary/10 text-primary",
    route: "/fees",
    details: [
      "Create fee types (Tuition, Transport, etc.)",
      "Assign fees to classes",
      "Record student payments",
      "Track paid and remaining amounts"
    ]
  },
  {
    number: 10,
    title: "Reports & Analytics",
    description: "View comprehensive reports on attendance, academic performance, and financial summaries.",
    icon: BarChart3,
    color: "bg-primary/10 text-primary",
    route: "/reports",
    details: [
      "Attendance summary reports",
      "Exam performance analytics",
      "Fee collection reports",
      "Export reports as Excel or CSV"
    ]
  },
  {
    number: 11,
    title: "Parent Portal",
    description: "Parents can log in to view their children's attendance, exam results, and fee status — all read-only.",
    icon: Users,
    color: "bg-primary/10 text-primary",
    route: "/parent",
    details: [
      "Parents see only their own children",
      "View attendance records",
      "Check exam results and grades",
      "Monitor fee payments"
    ]
  },
  {
    number: 12,
    title: "Bulk Import Students",
    description: "Save time by uploading student data in bulk using an Excel or CSV template.",
    icon: Upload,
    color: "bg-primary/10 text-primary",
    route: "/import",
    details: [
      "Download the import template",
      "Fill in student data in Excel",
      "Upload the file",
      "Preview, validate, and import"
    ]
  },
];

const roleAccess = [
  {
    role: "Admin",
    icon: Shield,
    badge: "Full Access",
    access: ["All modules", "User management", "Settings", "Reports", "Export data", "Import students"],
  },
  {
    role: "Teacher",
    icon: BookOpen,
    badge: "Limited Access",
    access: ["View assigned classes", "Mark attendance", "Enter exam marks", "View student records"],
  },
  {
    role: "Student",
    icon: GraduationCap,
    badge: "View Only",
    access: ["View enrolled classes", "Check grades & results", "View attendance"],
  },
  {
    role: "Parent",
    icon: Users,
    badge: "View Only",
    access: ["View children's data", "Attendance records", "Exam results", "Fee status"],
  },
];

export default function HelpGuide() {
  const { signOut } = useAuth();
  const { settings } = useSchoolSettings();
  const navigate = useNavigate();
  const schoolName = settings?.school_name || "School ERP";

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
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

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-12">

        {/* Hero Section */}
        <section className="text-center space-y-4 py-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-4">
            <GraduationCap className="h-10 w-10 text-primary" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            How to Use {schoolName}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            A complete step-by-step guide to manage your school — from setup to daily operations. Follow these steps in order for the best experience.
          </p>
        </section>

        <Separator />

        {/* Quick Overview - System Flow */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-foreground">System Overview</h3>
            <p className="text-muted-foreground">How the system works from start to finish</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Settings, label: "1. Setup", sub: "School, Classes, Subjects" },
              { icon: UserPlus, label: "2. Register", sub: "Users, Students, Parents" },
              { icon: PenLine, label: "3. Operate", sub: "Attendance, Exams, Fees" },
              { icon: BarChart3, label: "4. Analyze", sub: "Reports & Export" },
            ].map((item, i) => (
              <Card key={i} className="text-center border-2 border-border hover:border-primary/30 transition-colors">
                <CardContent className="pt-6 pb-4 space-y-3">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10">
                    <item.icon className="h-7 w-7 text-primary" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground text-lg">{item.label}</p>
                    <p className="text-sm text-muted-foreground">{item.sub}</p>
                  </div>
                  {i < 3 && (
                    <div className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2">
                      <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        {/* Step-by-Step Guide */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-foreground">Step-by-Step Guide</h3>
            <p className="text-muted-foreground">Follow these steps to set up and use your school management system</p>
          </div>

          <div className="space-y-4">
            {steps.map((step) => (
              <Card
                key={step.number}
                className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => step.route && navigate(step.route)}
              >
                <CardContent className="p-0">
                  <div className="flex items-start gap-4 p-6">
                    {/* Step Number */}
                    <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground font-bold text-lg">
                      {step.number}
                    </div>

                    {/* Content */}
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className={`flex items-center justify-center w-8 h-8 rounded-lg ${step.color}`}>
                          <step.icon className="h-4 w-4" />
                        </div>
                        <h4 className="text-lg font-semibold text-foreground">{step.title}</h4>
                        {step.route && (
                          <Badge variant="outline" className="text-xs">
                            {step.route}
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground">{step.description}</p>

                      {/* Detail bullets */}
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {step.details.map((detail, i) => (
                          <div key={i} className="flex items-center gap-2 text-sm text-foreground">
                            <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />
                            <span>{detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Arrow */}
                    {step.route && (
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

        <Separator />

        {/* Role Access Matrix */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-foreground">User Roles & Access</h3>
            <p className="text-muted-foreground">Each role has different permissions in the system</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
                    <div key={i} className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        {/* Data Flow Diagram */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-foreground">How Data Flows</h3>
            <p className="text-muted-foreground">Understanding how different modules connect together</p>
          </div>

          <Card>
            <CardContent className="p-6">
              <div className="space-y-6">
                {/* Row 1: Foundation */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Foundation Setup</p>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { icon: Settings, label: "School Settings" },
                      { icon: Layers, label: "Classes & Sections" },
                      { icon: Library, label: "Subjects" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary/5 border border-primary/20">
                        <item.icon className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium text-foreground">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="flex flex-col items-center">
                    <div className="w-px h-4 bg-border" />
                    <ArrowRight className="h-4 w-4 text-muted-foreground rotate-90" />
                    <div className="w-px h-4 bg-border" />
                  </div>
                </div>

                {/* Row 2: People */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">People Registration</p>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { icon: UserCheck, label: "Users & Roles" },
                      { icon: GraduationCap, label: "Students" },
                      { icon: Users, label: "Parents" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary border border-border">
                        <item.icon className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium text-foreground">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="flex flex-col items-center">
                    <div className="w-px h-4 bg-border" />
                    <ArrowRight className="h-4 w-4 text-muted-foreground rotate-90" />
                    <div className="w-px h-4 bg-border" />
                  </div>
                </div>

                {/* Row 3: Daily Operations */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Daily Operations</p>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { icon: ClipboardCheck, label: "Attendance" },
                      { icon: FileText, label: "Exams & Marks" },
                      { icon: DollarSign, label: "Fee Collection" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent border border-border">
                        <item.icon className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium text-foreground">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="flex flex-col items-center">
                    <div className="w-px h-4 bg-border" />
                    <ArrowRight className="h-4 w-4 text-muted-foreground rotate-90" />
                    <div className="w-px h-4 bg-border" />
                  </div>
                </div>

                {/* Row 4: Output */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Reports & Output</p>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { icon: BarChart3, label: "Reports & Analytics" },
                      { icon: Download, label: "Excel / CSV Export" },
                      { icon: Eye, label: "Parent Portal" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-muted border border-border">
                        <item.icon className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium text-foreground">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        <Separator />

        {/* Export Features */}
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-foreground">Export & Import Features</h3>
            <p className="text-muted-foreground">Easily move data in and out of the system</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <Download className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Export Data</CardTitle>
                    <CardDescription>Download data as Excel or CSV</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {["Student records", "Attendance reports", "Exam results", "Fee & payment data"].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <Upload className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Import Students</CardTitle>
                    <CardDescription>Upload Excel/CSV to add students</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {["Download template first", "Fill student data in Excel", "Upload & preview data", "Validate & import"].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator />

        {/* Quick Start CTA */}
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
      </div>
    </main>
  );
}
