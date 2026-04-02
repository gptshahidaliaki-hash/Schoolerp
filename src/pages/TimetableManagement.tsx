import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Clock, Calendar, UserCheck, History, CalendarDays } from "lucide-react";
import { PeriodSetupTab } from "@/components/timetable/PeriodSetupTab";
import { ClassTimetableTab } from "@/components/timetable/ClassTimetableTab";
import { SubstitutionTab } from "@/components/timetable/SubstitutionTab";
import { TeachingHistoryTab } from "@/components/timetable/TeachingHistoryTab";
import { MyScheduleTab } from "@/components/timetable/MyScheduleTab";

export default function TimetableManagement() {
  const { role, isAdmin, isViewer } = useAuth();
  const navigate = useNavigate();

  const defaultTab = role === "teacher" ? "my-schedule" : isAdmin ? "periods" : "timetable";

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Timetable Management</h1>
            <p className="text-sm text-muted-foreground">Periods, schedules, substitutions & history</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-6">
        <Tabs defaultValue={defaultTab}>
          <TabsList className="mb-6 flex-wrap">
            {isAdmin && (
              <TabsTrigger value="periods" className="gap-2"><Clock className="h-4 w-4" />Period Setup</TabsTrigger>
            )}
            <TabsTrigger value="timetable" className="gap-2"><Calendar className="h-4 w-4" />Class Timetable</TabsTrigger>
            {role === "teacher" && (
              <TabsTrigger value="my-schedule" className="gap-2"><CalendarDays className="h-4 w-4" />My Schedule</TabsTrigger>
            )}
            {isAdmin && (
              <TabsTrigger value="substitution" className="gap-2"><UserCheck className="h-4 w-4" />Substitutions</TabsTrigger>
            )}
            <TabsTrigger value="history" className="gap-2"><History className="h-4 w-4" />Teaching History</TabsTrigger>
          </TabsList>

          {isAdmin && <TabsContent value="periods"><PeriodSetupTab /></TabsContent>}
          <TabsContent value="timetable"><ClassTimetableTab /></TabsContent>
          {role === "teacher" && <TabsContent value="my-schedule"><MyScheduleTab /></TabsContent>}
          {isAdmin && <TabsContent value="substitution"><SubstitutionTab /></TabsContent>}
          <TabsContent value="history"><TeachingHistoryTab /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
