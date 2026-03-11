import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export function TeachingHistoryTab() {
  const { role, user } = useAuth();

  const { data: history, isLoading } = useQuery({
    queryKey: ["teaching_history", role, user?.id],
    queryFn: async () => {
      // Get regular timetable entries
      let timetableQuery = supabase
        .from("timetable")
        .select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number, start_time, end_time)");

      if (role === "teacher") {
        timetableQuery = timetableQuery.eq("teacher_id", user!.id);
      }

      const { data: timetableData, error: te } = await timetableQuery;
      if (te) throw te;

      // Get substitutions
      let subQuery = supabase
        .from("teacher_substitutions")
        .select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number, start_time, end_time)");

      if (role === "teacher") {
        subQuery = subQuery.or(`original_teacher_id.eq.${user!.id},substitute_teacher_id.eq.${user!.id}`);
      }

      const { data: subData, error: se } = await subQuery;
      if (se) throw se;

      // Collect all teacher IDs
      const allIds = new Set<string>();
      timetableData?.forEach(t => allIds.add(t.teacher_id));
      subData?.forEach(s => { allIds.add(s.original_teacher_id); allIds.add(s.substitute_teacher_id); });

      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", [...allIds]);
      const nameMap: Record<string, string> = {};
      profiles?.forEach(p => { nameMap[p.user_id] = p.full_name; });

      const rows: any[] = [];

      // Regular timetable entries
      timetableData?.forEach(t => {
        rows.push({
          id: t.id,
          teacher_name: nameMap[t.teacher_id] || "Unknown",
          class_name: t.classes?.name || "",
          section_name: t.sections?.name || "",
          subject_name: t.subjects?.name || "",
          period: t.timetable_periods?.period_number,
          day: t.day_of_week || "—",
          date: null,
          status: "Normal",
        });
      });

      // Substitutions
      subData?.forEach(s => {
        rows.push({
          id: `sub-${s.id}`,
          teacher_name: nameMap[s.substitute_teacher_id] || "Unknown",
          class_name: s.classes?.name || "",
          section_name: s.sections?.name || "",
          subject_name: s.subjects?.name || "",
          period: s.timetable_periods?.period_number,
          day: null,
          date: s.date,
          status: "Substitute",
          original_teacher: nameMap[s.original_teacher_id] || "Unknown",
        });
      });

      return rows;
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teaching History</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Teacher</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Day / Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : !history?.length ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No teaching records found</TableCell></TableRow>
            ) : history.map(h => (
              <TableRow key={h.id}>
                <TableCell className="font-medium">{h.teacher_name}</TableCell>
                <TableCell>{h.class_name}{h.section_name ? ` - ${h.section_name}` : ""}</TableCell>
                <TableCell>{h.subject_name}</TableCell>
                <TableCell>Period {h.period}</TableCell>
                <TableCell>{h.date || h.day}</TableCell>
                <TableCell>
                  <Badge variant={h.status === "Substitute" ? "secondary" : "default"}>
                    {h.status}
                  </Badge>
                  {h.status === "Substitute" && (
                    <span className="ml-2 text-xs text-muted-foreground">for {h.original_teacher}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
