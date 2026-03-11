import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function MyScheduleTab() {
  const { user } = useAuth();
  const today = format(new Date(), "yyyy-MM-dd");
  const dayOfWeek = DAY_NAMES[new Date().getDay()];

  const { data: schedule, isLoading } = useQuery({
    queryKey: ["my_schedule", user?.id, today],
    queryFn: async () => {
      if (!user) return [];

      // Get regular timetable for today's day
      const { data: regular, error: re } = await supabase
        .from("timetable")
        .select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number, start_time, end_time)")
        .eq("teacher_id", user.id)
        .eq("day_of_week", dayOfWeek);
      if (re) throw re;

      // Get substitutions assigned TO this teacher for today
      const { data: subsIn, error: se } = await supabase
        .from("teacher_substitutions")
        .select("*, classes(name), sections(name), subjects(name), timetable_periods(period_number, start_time, end_time)")
        .eq("substitute_teacher_id", user.id)
        .eq("date", today);
      if (se) throw se;

      // Get substitutions where this teacher is replaced today (to exclude from regular)
      const { data: subsOut } = await supabase
        .from("teacher_substitutions")
        .select("period_id, class_id")
        .eq("original_teacher_id", user.id)
        .eq("date", today);

      const replacedKeys = new Set(
        subsOut?.map(s => `${s.period_id}-${s.class_id}`) || []
      );

      const rows: any[] = [];

      // Add regular slots (excluding ones where teacher is substituted)
      regular?.forEach(t => {
        const key = `${t.period_id}-${t.class_id}`;
        if (!replacedKeys.has(key)) {
          rows.push({
            id: t.id,
            period_number: t.timetable_periods?.period_number,
            start_time: t.timetable_periods?.start_time,
            end_time: t.timetable_periods?.end_time,
            class_name: t.classes?.name || "",
            section_name: t.sections?.name || "",
            subject_name: t.subjects?.name || "",
            status: "Regular",
          });
        }
      });

      // Add substitute assignments
      subsIn?.forEach(s => {
        rows.push({
          id: `sub-${s.id}`,
          period_number: s.timetable_periods?.period_number,
          start_time: s.timetable_periods?.start_time,
          end_time: s.timetable_periods?.end_time,
          class_name: s.classes?.name || "",
          section_name: s.sections?.name || "",
          subject_name: s.subjects?.name || "",
          status: "Substitute",
        });
      });

      rows.sort((a, b) => (a.period_number || 0) - (b.period_number || 0));
      return rows;
    },
    enabled: !!user,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Schedule — {dayOfWeek}, {today}</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : !schedule?.length ? (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No classes scheduled for today</TableCell></TableRow>
            ) : schedule.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">Period {s.period_number}</TableCell>
                <TableCell className="text-muted-foreground">{s.start_time} – {s.end_time}</TableCell>
                <TableCell>{s.class_name}{s.section_name ? ` - ${s.section_name}` : ""}</TableCell>
                <TableCell>{s.subject_name}</TableCell>
                <TableCell>
                  <Badge variant={s.status === "Substitute" ? "secondary" : "default"}>{s.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
