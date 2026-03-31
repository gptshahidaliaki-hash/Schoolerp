import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ArrowLeft, Loader2, IdCard, Download } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolSettings } from "@/hooks/useSchoolSettings";

export default function StudentIdCards() {
  const navigate = useNavigate();
  const { settings } = useSchoolSettings();
  const schoolName = settings?.school_name || "School";

  const [classFilter, setClassFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data: classes = [] } = useQuery({
    queryKey: ["classes-idcard"],
    queryFn: async () => {
      const { data } = await supabase.from("classes").select("id, name").order("name");
      return data || [];
    },
  });

  const { data: sections = [] } = useQuery({
    queryKey: ["sections-idcard"],
    queryFn: async () => {
      const { data } = await supabase.from("sections").select("id, name, class_id");
      return data || [];
    },
  });

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["students-idcard", classFilter],
    queryFn: async () => {
      let q = supabase.from("students").select("id, student_id, full_name, photo_url, class_id, section_id, status").eq("status", "Active").order("full_name");
      if (classFilter) q = q.eq("class_id", classFilter);
      const { data } = await q;
      return data || [];
    },
  });

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selected.size === students.length) setSelected(new Set());
    else setSelected(new Set(students.map((s) => s.id)));
  };

  const selectedStudents = students.filter((s) => selected.has(s.id));
  const getInitials = (n: string) => n.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

  const printCards = () => {
    const cards = (selectedStudents.length > 0 ? selectedStudents : students);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ID Cards</title>
<style>
@media print { body { margin: 0; } .card { break-inside: avoid; } }
body { font-family: Arial, sans-serif; }
.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; padding: 16px; }
.card { border: 2px solid #333; border-radius: 12px; padding: 16px; text-align: center; width: 320px; }
.card h3 { margin: 4px 0; font-size: 14px; color: #333; }
.card .school { font-size: 16px; font-weight: bold; color: #1a56db; margin-bottom: 8px; }
.card .photo { width: 80px; height: 80px; border-radius: 50%; object-fit: cover; margin: 8px auto; border: 2px solid #ddd; }
.card .placeholder { width: 80px; height: 80px; border-radius: 50%; background: #e5e7eb; display: flex; align-items: center; justify-content: center; margin: 8px auto; font-size: 24px; font-weight: bold; color: #9ca3af; }
.card .name { font-size: 18px; font-weight: bold; margin: 4px 0; }
.card .info { font-size: 12px; color: #666; margin: 2px 0; }
.card .sid { font-size: 14px; font-weight: bold; color: #1a56db; margin: 4px 0; }
.qr { margin-top: 8px; }
.qr img { width: 80px; height: 80px; }
</style></head><body>
<div class="grid">
${cards.map((s) => {
  const cls = classMap.get(s.class_id || "") || "";
  const sec = sectionMap.get(s.section_id || "") || "";
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(window.location.origin + "/student/" + s.id)}`;
  return `<div class="card">
  <div class="school">${schoolName}</div>
  ${s.photo_url ? `<img class="photo" src="${s.photo_url}" alt="${s.full_name}" />` : `<div class="placeholder">${getInitials(s.full_name)}</div>`}
  <div class="name">${s.full_name}</div>
  <div class="sid">${s.student_id || "—"}</div>
  <div class="info">${cls}${sec ? " - " + sec : ""}</div>
  <div class="qr"><img src="${qrUrl}" alt="QR" /></div>
</div>`;
}).join("")}
</div></body></html>`;

    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 500);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <IdCard className="h-5 w-5 text-primary" />
            <div>
              <h1 className="text-lg font-semibold text-foreground">Student ID Cards</h1>
              <p className="text-sm text-muted-foreground">Generate and print student ID cards with QR codes</p>
            </div>
          </div>
          <Button onClick={printCards} disabled={students.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Print / Download PDF
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
        <div className="flex items-center gap-4 flex-wrap">
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-48"><SelectValue placeholder="All Classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={selectAll}>
            {selected.size === students.length ? "Deselect All" : "Select All"}
          </Button>
          {selected.size > 0 && <Badge variant="secondary">{selected.size} selected</Badge>}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((s) => (
              <Card key={s.id} className={`cursor-pointer transition-all ${selected.has(s.id) ? "ring-2 ring-primary" : ""}`} onClick={() => toggleSelect(s.id)}>
                <CardContent className="p-4 flex items-center gap-4">
                  <Checkbox checked={selected.has(s.id)} className="flex-shrink-0" />
                  <Avatar className="h-10 w-10">
                    {s.photo_url ? <AvatarImage src={s.photo_url} /> : null}
                    <AvatarFallback className="text-xs">{getInitials(s.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">{s.full_name}</p>
                    <p className="text-xs text-muted-foreground">{s.student_id || "—"} · {classMap.get(s.class_id || "") || ""}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
