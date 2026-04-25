import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Bell, DollarSign, CalendarX, FileText, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

type Notif = {
  id: string;
  icon: React.ElementType;
  message: string;
  time: string;
  tone: "warn" | "info" | "ok";
};

const READ_KEY = "erp_notifications_read";

function loadRead(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

export function NotificationBell() {
  const today = format(new Date(), "yyyy-MM-dd");
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(loadRead());

  const { data: unpaid = [] } = useQuery({
    queryKey: ["notif-unpaid"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_fees")
        .select("student_id, remaining_amount")
        .gt("remaining_amount", 0);
      return data ?? [];
    },
  });

  const { data: studentsCount = 0 } = useQuery({
    queryKey: ["notif-students-count"],
    queryFn: async () => {
      const { count } = await supabase.from("students").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: attendanceToday = [] } = useQuery({
    queryKey: ["notif-attendance", today],
    queryFn: async () => {
      const { data } = await supabase.from("attendance_students").select("status").eq("date", today);
      return data ?? [];
    },
  });

  const { data: latestExams = [] } = useQuery({
    queryKey: ["notif-exams"],
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, exam_name, created_at")
        .order("created_at", { ascending: false })
        .limit(3);
      return data ?? [];
    },
  });

  const notifications: Notif[] = [];
  const unpaidStudents = new Set(unpaid.map((u: any) => u.student_id)).size;
  if (unpaidStudents > 0) {
    notifications.push({
      id: `unpaid-${unpaidStudents}`,
      icon: DollarSign,
      message: `${unpaidStudents} student${unpaidStudents > 1 ? "s have" : " has"} outstanding fees`,
      time: "Today",
      tone: "warn",
    });
  }
  const presentRate = attendanceToday.length
    ? (attendanceToday.filter((a: any) => a.status === "present" || a.status === "late").length / attendanceToday.length) * 100
    : null;
  if (presentRate !== null && presentRate < 75) {
    notifications.push({
      id: `lowatt-${today}`,
      icon: CalendarX,
      message: `Low attendance today (${presentRate.toFixed(0)}%)`,
      time: "Today",
      tone: "warn",
    });
  }
  if (studentsCount > 0 && attendanceToday.length === 0) {
    notifications.push({
      id: `noatt-${today}`,
      icon: CalendarX,
      message: "Attendance not yet marked today",
      time: "Today",
      tone: "info",
    });
  }
  latestExams.forEach((e: any) => {
    notifications.push({
      id: `exam-${e.id}`,
      icon: FileText,
      message: `Exam ready: ${e.exam_name}`,
      time: format(new Date(e.created_at), "PP"),
      tone: "info",
    });
  });

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const markAllRead = () => {
    const next = new Set(readIds);
    notifications.forEach((n) => next.add(n.id));
    setReadIds(next);
    localStorage.setItem(READ_KEY, JSON.stringify(Array.from(next)));
  };

  useEffect(() => {
    if (open && unreadCount > 0) {
      // mark read on open after a brief delay to allow user to see badge
      const t = setTimeout(markAllRead, 800);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] flex items-center justify-center rounded-full"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between p-3 border-b">
          <div>
            <p className="text-sm font-semibold text-foreground">Updates</p>
            <p className="text-[10px] text-muted-foreground">Updated on refresh</p>
          </div>
          {notifications.length > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={markAllRead}>
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              <span>You're all caught up</span>
            </div>
          ) : (
            <ul className="divide-y">
              {notifications.map((n) => {
                const Icon = n.icon;
                const isRead = readIds.has(n.id);
                return (
                  <li key={n.id} className={`flex items-start gap-3 p-3 ${isRead ? "" : "bg-primary/5"}`}>
                    <div
                      className={`mt-0.5 rounded-md p-1.5 ${
                        n.tone === "warn"
                          ? "bg-destructive/10 text-destructive"
                          : n.tone === "ok"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-primary/10 text-primary"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground">{n.message}</p>
                      <p className="text-xs text-muted-foreground">{n.time}</p>
                    </div>
                    {!isRead && <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
