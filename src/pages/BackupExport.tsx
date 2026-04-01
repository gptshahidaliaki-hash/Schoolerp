import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, HardDrive, Download, CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const BACKUP_TABLES = [
  "students", "profiles", "classes", "sections", "subjects",
  "teacher_assignments", "timetable", "timetable_periods",
  "attendance_students", "attendance_staff", "exams", "marks",
  "student_fees", "fee_types", "payments", "school_settings",
  "user_roles",
] as const;

export default function BackupExport() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [confirmBackup, setConfirmBackup] = useState(false);

  const downloadBackup = async () => {
    setConfirmBackup(false);
    setLoading(true);
    setProgress(0);

    try {
      const backup: Record<string, any[]> = {};
      for (let i = 0; i < BACKUP_TABLES.length; i++) {
        const table = BACKUP_TABLES[i];
        setProgress(Math.round(((i + 1) / BACKUP_TABLES.length) * 90));
        const { data, error } = await supabase.from(table).select("*");
        if (error) {
          console.warn(`Skipped ${table}: ${error.message}`);
          backup[table] = [];
        } else {
          backup[table] = data || [];
        }
      }

      setProgress(95);
      const today = new Date().toISOString().split("T")[0];
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `school_backup_${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setProgress(100);
      toast({ title: "Backup downloaded", description: `${BACKUP_TABLES.length} tables exported successfully.` });
    } catch (err: any) {
      toast({ title: "Backup failed", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <HardDrive className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">System Backup</h1>
            <p className="text-sm text-muted-foreground">Download a full backup of your school data</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4" /> Download Backup
            </CardTitle>
            <CardDescription>
              Exports all school data (students, classes, attendance, exams, marks, fees, payments, timetable, settings) as a JSON file. 
              This is a read-only export — no data is modified.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border p-4 bg-muted/30">
              <p className="text-sm font-medium text-foreground mb-2">Tables included:</p>
              <div className="flex flex-wrap gap-2">
                {BACKUP_TABLES.map(t => (
                  <span key={t} className="text-xs px-2 py-1 rounded bg-primary/10 text-primary">{t}</span>
                ))}
              </div>
            </div>
            <Button onClick={() => setConfirmBackup(true)} disabled={loading} size="lg">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Download Backup
            </Button>
          </CardContent>
        </Card>

        {loading && (
          <Card>
            <CardContent className="p-4 space-y-2">
              <p className="text-sm text-muted-foreground">Exporting data...</p>
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground">{progress}%</p>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmBackup} onOpenChange={setConfirmBackup}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Download System Backup?</AlertDialogTitle>
            <AlertDialogDescription>
              This will export all school data as a JSON file. No data will be modified — this is a read-only operation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={downloadBackup}>
              <Download className="h-4 w-4 mr-2" /> Download
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
