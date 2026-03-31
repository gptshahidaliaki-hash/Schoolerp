import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, Database, Trash2, Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const DEMO_CLASSES = Array.from({ length: 10 }, (_, i) => ({
  name: `Class ${String(i + 1).padStart(2, "0")}`,
  sections: ["A", "B"],
}));

const DEMO_SUBJECTS = ["Math", "English", "Science", "Arabic", "Islamic Studies"];

const MALE_NAMES = ["Ahmed", "Mohammed", "Omar", "Ali", "Hassan", "Khalid", "Yousuf", "Ibrahim", "Faisal", "Saad", "Tariq", "Bilal", "Zaid"];
const FEMALE_NAMES = ["Fatima", "Aisha", "Maryam", "Sara", "Huda", "Noor", "Layla", "Zahra", "Amina", "Khadija", "Rania", "Dina", "Hana"];
const LAST_NAMES = ["Al-Rashid", "Khan", "Ahmed", "Ali", "Hassan", "Ibrahim", "Mohammed", "Al-Farsi", "Malik", "Saeed"];

function randomName(gender: string) {
  const first = gender === "male" ? MALE_NAMES[Math.floor(Math.random() * MALE_NAMES.length)] : FEMALE_NAMES[Math.floor(Math.random() * FEMALE_NAMES.length)];
  const last = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  return `${first} ${last}`;
}

function randomDOB(classNum: number) {
  const year = 2020 - classNum;
  const month = Math.floor(Math.random() * 12) + 1;
  const day = Math.floor(Math.random() * 28) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function DemoDataManager() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [confirmLoad, setConfirmLoad] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadDemo = async () => {
    setConfirmLoad(false);
    setLoading(true);
    setProgress(0);
    try {
      // 1. Create classes
      setStatus("Creating classes...");
      setProgress(10);
      const classInserts = DEMO_CLASSES.map((c) => ({ name: c.name, gender: "mixed" as string, is_demo: true }));
      const { data: createdClasses, error: clsErr } = await supabase.from("classes").insert(classInserts).select("id, name");
      if (clsErr) throw clsErr;

      // 2. Create sections
      setStatus("Creating sections...");
      setProgress(20);
      const sectionInserts: any[] = [];
      createdClasses?.forEach((cls) => {
        const dc = DEMO_CLASSES.find((d) => d.name === cls.name);
        dc?.sections.forEach((s) => sectionInserts.push({ name: s, class_id: cls.id, gender: "mixed", is_demo: true }));
      });
      const { data: createdSections, error: secErr } = await supabase.from("sections").insert(sectionInserts).select("id, name, class_id");
      if (secErr) throw secErr;

      // 3. Create subjects
      setStatus("Creating subjects...");
      setProgress(30);
      const subjectInserts: any[] = [];
      createdClasses?.forEach((cls) => {
        DEMO_SUBJECTS.forEach((sub) => subjectInserts.push({ name: sub, class_id: cls.id, is_demo: true }));
      });
      await supabase.from("subjects").insert(subjectInserts);

      // 4. Create students (25 per class section)
      setStatus("Creating students...");
      setProgress(40);
      const studentInserts: any[] = [];
      createdSections?.forEach((sec) => {
        const classNum = parseInt(createdClasses?.find((c) => c.id === sec.class_id)?.name.replace("Class ", "") || "1");
        for (let i = 0; i < 25; i++) {
          const gender = Math.random() > 0.5 ? "male" : "female";
          studentInserts.push({
            full_name: randomName(gender),
            gender,
            class_id: sec.class_id,
            section_id: sec.id,
            date_of_birth: randomDOB(classNum),
            admission_date: "2025-09-01",
            status: "Active",
            is_demo: true,
          });
        }
      });

      // Insert in batches of 100
      for (let i = 0; i < studentInserts.length; i += 100) {
        const batch = studentInserts.slice(i, i + 100);
        const { error } = await supabase.from("students").insert(batch);
        if (error) throw error;
        setProgress(40 + Math.round((i / studentInserts.length) * 50));
      }

      setProgress(95);
      setStatus("Done!");
      setProgress(100);
      toast({ title: "Demo data loaded", description: `${createdClasses?.length} classes, ${createdSections?.length} sections, ${studentInserts.length} students created.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const resetDemo = async () => {
    setConfirmReset(false);
    setLoading(true);
    setProgress(0);
    try {
      setStatus("Removing demo students...");
      setProgress(20);
      await supabase.from("students").delete().eq("is_demo", true);

      setStatus("Removing demo subjects...");
      setProgress(40);
      await supabase.from("subjects").delete().eq("is_demo", true);

      setStatus("Removing demo sections...");
      setProgress(60);
      await supabase.from("sections").delete().eq("is_demo", true);

      setStatus("Removing demo classes...");
      setProgress(80);
      await supabase.from("classes").delete().eq("is_demo", true);

      setProgress(100);
      setStatus("Done!");
      toast({ title: "Demo data removed" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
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
          <Database className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Demo Data Manager</h1>
            <p className="text-sm text-muted-foreground">Load or reset sample school data</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><Upload className="h-4 w-4" /> Load Demo Data</CardTitle>
            <CardDescription>Creates 10 classes (A & B sections), 25 students each, and 5 subjects per class.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setConfirmLoad(true)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Load Demo Data
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-destructive"><Trash2 className="h-4 w-4" /> Reset Demo Data</CardTitle>
            <CardDescription>Removes ONLY data marked as demo. Your real data is safe.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setConfirmReset(true)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Reset Demo Data
            </Button>
          </CardContent>
        </Card>

        {loading && (
          <Card>
            <CardContent className="p-4 space-y-2">
              <p className="text-sm text-muted-foreground">{status}</p>
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground">{progress}%</p>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmLoad} onOpenChange={setConfirmLoad}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Load Demo Data?</AlertDialogTitle>
            <AlertDialogDescription>This will insert demo classes, sections, subjects, and students. Are you sure?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={loadDemo}>Load Demo Data</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Demo Data?</AlertDialogTitle>
            <AlertDialogDescription>This will delete ONLY demo data (is_demo = true). Your real data will not be affected.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={resetDemo} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Reset Demo Data</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
