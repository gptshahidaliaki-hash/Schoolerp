import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Loader2, BarChart3 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function TeacherWorkload() {
  const navigate = useNavigate();

  const { data: periods = [] } = useQuery({
    queryKey: ["periods-workload"],
    queryFn: async () => {
      const { data } = await supabase.from("timetable_periods").select("id").order("period_number");
      return data || [];
    },
  });

  const totalSlots = periods.length * DAYS.length;

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["teacher-workload", totalSlots],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      if (!roles?.length) return [];
      const teacherIds = roles.map((r) => r.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, employment_status").in("user_id", teacherIds);
      const { data: timetable } = await supabase.from("timetable").select("teacher_id");

      const countMap = new Map<string, number>();
      timetable?.forEach((t: any) => {
        countMap.set(t.teacher_id, (countMap.get(t.teacher_id) || 0) + 1);
      });

      return (profiles || []).map((p: any) => {
        const assigned = countMap.get(p.user_id) || 0;
        const free = totalSlots - assigned;
        return {
          id: p.user_id,
          name: p.full_name,
          status: p.employment_status || "Active",
          assigned,
          free,
          availability: free === 0 ? "Overloaded" : free === 1 ? "Limited" : "Available",
        };
      }).sort((a, b) => a.free - b.free);
    },
    enabled: totalSlots > 0,
  });

  const getAvailabilityBadge = (a: string) => {
    if (a === "Overloaded") return <Badge variant="destructive">Overloaded</Badge>;
    if (a === "Limited") return <Badge variant="secondary">Limited</Badge>;
    return <Badge variant="default">Available</Badge>;
  };

  const getStatusBadge = (s: string) => {
    if (s === "On Leave") return <Badge variant="secondary">On Leave</Badge>;
    if (s === "Resigned") return <Badge variant="destructive">Resigned</Badge>;
    if (s === "Terminated") return <Badge variant="destructive">Terminated</Badge>;
    return <Badge variant="outline">Active</Badge>;
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <BarChart3 className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Teacher Workload</h1>
            <p className="text-sm text-muted-foreground">Monitor teaching periods and availability</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{teachers.length}</p>
              <p className="text-xs text-muted-foreground">Total Teachers</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-destructive">{teachers.filter((t) => t.availability === "Overloaded").length}</p>
              <p className="text-xs text-muted-foreground">Overloaded</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-primary">{teachers.filter((t) => t.availability === "Available").length}</p>
              <p className="text-xs text-muted-foreground">Available</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">All Teachers ({totalSlots} total slots per week)</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Teacher</TableHead>
                    <TableHead>Employment</TableHead>
                    <TableHead>Assigned Periods</TableHead>
                    <TableHead>Free Periods</TableHead>
                    <TableHead>Availability</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teachers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell>{getStatusBadge(t.status)}</TableCell>
                      <TableCell>{t.assigned}</TableCell>
                      <TableCell>{t.free}</TableCell>
                      <TableCell>{getAvailabilityBadge(t.availability)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
