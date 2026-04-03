import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap, Users, BookOpen, ClipboardCheck, FileText, DollarSign,
  BarChart3, Calendar, LogIn, Loader2, Eye
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function DemoView() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ students: 0, classes: 0, teachers: 0, subjects: 0 });
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const [studRes, classRes, subRes, profRes] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).eq("is_demo", true),
        supabase.from("classes").select("id", { count: "exact", head: true }).eq("is_demo", true),
        supabase.from("subjects").select("id", { count: "exact", head: true }).eq("is_demo", true),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_demo", true),
      ]);
      setStats({
        students: studRes.count || 0,
        classes: classRes.count || 0,
        subjects: subRes.count || 0,
        teachers: profRes.count || 0,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  return (
    <main className="min-h-screen bg-background">
      {/* Demo Banner */}
      <div className="bg-amber-500 text-amber-950 px-4 py-2 flex items-center justify-center gap-3 flex-wrap">
        <Eye className="h-4 w-4" />
        <span className="font-semibold text-sm">Demo Mode — Read Only</span>
        <div className="flex gap-2 ml-4">
          <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => navigate("/login")}>
            <LogIn className="h-3 w-3 mr-1" /> Login to System
          </Button>
        </div>
      </div>

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">School ERP Demo</h1>
          </div>
          <Badge variant="outline">Demo</Badge>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
        <h2 className="text-2xl font-bold tracking-tight text-foreground mb-2">Welcome to the Demo</h2>
        <p className="text-muted-foreground mb-6">Explore the School ERP system with sample data. This is a read-only preview.</p>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : stats.students === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <p className="text-muted-foreground mb-4">No demo data loaded yet. Please login as Admin and load demo data first.</p>
              <Button onClick={() => navigate("/login")}>
                <LogIn className="mr-2 h-4 w-4" /> Login as Admin
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
              <StatCard label="Students" value={stats.students} icon={GraduationCap} />
              <StatCard label="Classes" value={stats.classes} icon={BookOpen} />
              <StatCard label="Teachers" value={stats.teachers} icon={Users} />
              <StatCard label="Subjects" value={stats.subjects} icon={Calendar} />
            </div>

            {/* Module cards */}
            <h3 className="text-lg font-semibold mb-4 text-foreground">Explore Modules</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DemoCard icon={GraduationCap} title="Students" desc="View student records" onClick={() => navigate("/students")} />
              <DemoCard icon={ClipboardCheck} title="Attendance" desc="View attendance records" onClick={() => navigate("/attendance")} />
              <DemoCard icon={FileText} title="Exams & Results" desc="View exam results" onClick={() => navigate("/exams")} />
              <DemoCard icon={DollarSign} title="Fees" desc="View fee structure" onClick={() => navigate("/fees")} />
              <DemoCard icon={BarChart3} title="Reports" desc="View analytics" onClick={() => navigate("/reports")} />
              <DemoCard icon={Calendar} title="Timetable" desc="View schedules" onClick={() => navigate("/timetable")} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: React.ElementType }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function DemoCard({ icon: Icon, title, desc, onClick }: { icon: React.ElementType; title: string; desc: string; onClick?: () => void }) {
  return (
    <Card className="cursor-pointer transition-colors hover:bg-muted/50" onClick={onClick}>
      <CardContent className="flex items-center gap-4 p-4 sm:p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground truncate">{desc}</p>
        </div>
      </CardContent>
    </Card>
  );
}
