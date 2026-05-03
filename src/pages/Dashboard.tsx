import { useAuth, type AppRole } from "@/hooks/useAuth";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LogOut, GraduationCap, Users, BookOpen, UserCheck, Settings, Library, ClipboardCheck, FileText, DollarSign, BarChart3, Upload, HelpCircle, Calendar, Monitor, Wand2, ArrowUpCircle, IdCard, Database, HardDrive, Eye, Shield, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ViewerBanner } from "@/components/ViewerBanner";
import { SmartAlerts } from "@/components/SmartAlerts";
import { TodayActionCenter } from "@/components/TodayActionCenter";
import { NotificationBell } from "@/components/NotificationBell";
import { FinancialOutstandingCard } from "@/components/FinancialOutstandingCard";
import { DailyFlowCard } from "@/components/DailyFlowCard";
import { FeesSummaryCard } from "@/components/FeesSummaryCard";

const roleConfig: Record<string, { label: string; icon: React.ElementType; color: "default" | "secondary" | "outline" | "destructive" }> = {
  super_admin: { label: "Super Admin", icon: Shield, color: "destructive" },
  admin: { label: "Administrator", icon: UserCheck, color: "default" },
  teacher: { label: "Teacher", icon: BookOpen, color: "secondary" },
  student: { label: "Student", icon: GraduationCap, color: "secondary" },
  parent: { label: "Parent", icon: Users, color: "outline" },
  viewer: { label: "Viewer", icon: Eye, color: "outline" },
};

export default function Dashboard() {
  const { user, role, signOut, isAdmin, isViewer } = useAuth();
  const { settings } = useSchoolSettings();
  const navigate = useNavigate();
  const schoolName = settings?.school_name || "School ERP";

  if (!role) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-md text-center">
          <CardHeader><CardTitle>No Role Assigned</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">Your account doesn't have a role yet. Please contact the administrator.</p>
            <Button variant="outline" onClick={signOut}><LogOut className="mr-2 h-4 w-4" /> Sign Out</Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const config = roleConfig[role] || roleConfig.admin;

  return (
    <main className="min-h-screen bg-background">
      {isViewer && <ViewerBanner />}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-4 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            {settings?.logo_url && (
              <img src={settings.logo_url} alt="Logo" className="h-8 w-8 rounded object-contain" />
            )}
            <GraduationCap className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">{schoolName}</h1>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Badge variant={config.color}>{config.label}</Badge>
            <span className="text-sm text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button variant="ghost" size="icon" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
        <h2 className="text-2xl font-bold tracking-tight text-foreground mb-6">Welcome, {config.label}</h2>

        {isAdmin && (
          <>
            {/* Priority 1: Single daily flow message (yesterday → today by phase) */}
            <DailyFlowCard />
            {/* Priority 2: Financial outstanding */}
            <FinancialOutstandingCard />
            {/* Priority 3: Fees summary list */}
            <FeesSummaryCard />
            {/* Lightweight task list (marks pending etc.) */}
            <TodayActionCenter />
            <SmartAlerts />
          </>
        )}

        {isAdmin && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DashCard icon={Users} title="Users" desc="Manage all users and roles" onClick={() => navigate("/users")} />
            <DashCard icon={BookOpen} title="Classes" desc="Manage classes & sections" onClick={() => navigate("/classes")} />
            <DashCard icon={GraduationCap} title="Students" desc="Student records & admissions" onClick={() => navigate("/students")} />
            <DashCard icon={Library} title="Subjects" desc="Subjects & teacher assignments" onClick={() => navigate("/subjects")} />
            <DashCard icon={ClipboardCheck} title="Attendance" desc="Student & staff attendance" onClick={() => navigate("/attendance")} />
            <DashCard icon={FileText} title="Exams & Results" desc="Exams, marks & report cards" onClick={() => navigate("/exams")} />
            <DashCard icon={DollarSign} title="Fees & Finance" desc="Fee structure & payments" onClick={() => navigate("/fees")} />
            <DashCard icon={BarChart3} title="Reports" desc="Analytics & summaries" onClick={() => navigate("/reports")} />
            <DashCard icon={Calendar} title="Timetable" desc="Periods, schedules & substitutions" onClick={() => navigate("/timetable")} />
            <DashCard icon={Monitor} title="Live Dashboard" desc="Real-time school overview" onClick={() => navigate("/live-dashboard")} />
            <DashCard icon={Wand2} title="Smart Timetable" desc="Generate timetable automatically" onClick={() => navigate("/timetable-generator")} />
            <DashCard icon={ArrowUpCircle} title="Promotion" desc="Promote students to next class" onClick={() => navigate("/promotion")} />
            <DashCard icon={Upload} title="Import Students" desc="Bulk import from Excel/CSV" onClick={() => navigate("/import")} />
            <DashCard icon={IdCard} title="ID Cards" desc="Generate student ID cards" onClick={() => navigate("/id-cards")} />
            <DashCard icon={BarChart3} title="Teacher Workload" desc="Monitor teacher schedules" onClick={() => navigate("/teacher-workload")} />
            <DashCard icon={Users} title="Parent Portal" desc="View parent interface" onClick={() => navigate("/parent")} />
            <DashCard icon={Database} title="Demo Data" desc="Load or reset sample data" onClick={() => navigate("/demo-data")} />
            <DashCard icon={HardDrive} title="Backup" desc="Download system backup" onClick={() => navigate("/backup")} />
            <DashCard icon={ShieldAlert} title="System Audit" desc="Data integrity & health checks" onClick={() => navigate("/audit")} />
            <DashCard icon={Settings} title="Settings" desc="School settings & theme" onClick={() => navigate("/settings")} />
            <DashCard icon={HelpCircle} title="User Guide" desc="How to use this system" onClick={() => navigate("/guide")} />
          </div>
        )}

        {isViewer && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DashCard icon={GraduationCap} title="Students" desc="View student records" onClick={() => navigate("/students")} />
            <DashCard icon={ClipboardCheck} title="Attendance" desc="View attendance records" onClick={() => navigate("/attendance")} />
            <DashCard icon={FileText} title="Exams & Results" desc="View exam results" onClick={() => navigate("/exams")} />
            <DashCard icon={BarChart3} title="Reports" desc="View analytics" onClick={() => navigate("/reports")} />
            <DashCard icon={Calendar} title="Timetable" desc="View schedules" onClick={() => navigate("/timetable")} />
            <DashCard icon={Monitor} title="Live Dashboard" desc="Real-time overview" onClick={() => navigate("/live-dashboard")} />
            <DashCard icon={HelpCircle} title="User Guide" desc="How to use this system" onClick={() => navigate("/guide")} />
          </div>
        )}

        {role === "teacher" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DashCard icon={Calendar} title="My Schedule" desc="Today's timetable & substitutions" onClick={() => navigate("/timetable")} />
            <DashCard icon={ClipboardCheck} title="Attendance" desc="Mark student attendance" onClick={() => navigate("/attendance")} />
            <DashCard icon={FileText} title="Exams & Results" desc="Enter marks for your classes" onClick={() => navigate("/exams")} />
            <DashCard icon={BookOpen} title="My Classes" desc="View assigned classes" />
            <DashCard icon={GraduationCap} title="Students" desc="View student records" />
            <DashCard icon={HelpCircle} title="User Guide" desc="How to use this system" onClick={() => navigate("/guide")} />
          </div>
        )}

        {role === "student" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <DashCard icon={BookOpen} title="My Classes" desc="View enrolled classes" />
            <DashCard icon={GraduationCap} title="My Grades" desc="View academic records" />
          </div>
        )}

        {role === "parent" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <DashCard icon={GraduationCap} title="Parent Portal" desc="View children's records, attendance, results & fees" onClick={() => navigate("/parent")} />
          </div>
        )}
      </div>
    </main>
  );
}

function DashCard({ icon: Icon, title, desc, onClick }: { icon: React.ElementType; title: string; desc: string; onClick?: () => void }) {
  return (
    <Card className="cursor-pointer transition-colors hover:bg-muted/50" onClick={onClick}>
      <CardContent className="flex items-center gap-4 p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-medium text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{desc}</p>
        </div>
      </CardContent>
    </Card>
  );
}
