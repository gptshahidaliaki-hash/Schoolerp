import { GraduationCap } from "lucide-react";

interface GuideHeroProps {
  schoolName: string;
}

export default function GuideHero({ schoolName }: GuideHeroProps) {
  return (
    <section className="text-center space-y-4 py-8">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-4">
        <GraduationCap className="h-10 w-10 text-primary" />
      </div>
      <h2 className="text-3xl font-bold tracking-tight text-foreground">
        How to Use {schoolName}
      </h2>
      <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
        A complete guide covering every module — from initial setup to daily operations, timetables, substitutions, and reporting. Designed for non-technical school staff.
      </p>
    </section>
  );
}
