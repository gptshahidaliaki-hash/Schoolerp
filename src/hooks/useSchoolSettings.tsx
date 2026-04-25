import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface SchoolSettings {
  id: string;
  school_name: string;
  logo_url: string | null;
  phone: string;
  email: string;
  address: string;
  language: string;
  currency: string;
  academic_year: string;
  theme: string;
  school_start_time?: string;
  school_end_time?: string;
}

interface SchoolSettingsContextType {
  settings: SchoolSettings | null;
  loading: boolean;
  updateSettings: (updates: Partial<SchoolSettings>) => Promise<{ error: Error | null }>;
  refetch: () => Promise<void>;
}

const SchoolSettingsContext = createContext<SchoolSettingsContextType | undefined>(undefined);

export function SchoolSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchSettings = async () => {
    const { data } = await supabase
      .from("school_settings")
      .select("*")
      .limit(1)
      .maybeSingle();
    if (data) setSettings(data as SchoolSettings);
    setLoading(false);
  };

  useEffect(() => {
    if (user) {
      fetchSettings();
    } else {
      setLoading(false);
    }
  }, [user]);

  // Apply theme globally
  useEffect(() => {
    if (settings?.theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [settings?.theme]);

  const updateSettings = async (updates: Partial<SchoolSettings>) => {
    if (!settings) return { error: new Error("No settings found") };
    const { error } = await supabase
      .from("school_settings")
      .update(updates)
      .eq("id", settings.id);
    if (!error) {
      setSettings((prev) => (prev ? { ...prev, ...updates } : prev));
    }
    return { error: error as Error | null };
  };

  return (
    <SchoolSettingsContext.Provider value={{ settings, loading, updateSettings, refetch: fetchSettings }}>
      {children}
    </SchoolSettingsContext.Provider>
  );
}

export function useSchoolSettings() {
  const context = useContext(SchoolSettingsContext);
  if (!context) throw new Error("useSchoolSettings must be used within SchoolSettingsProvider");
  return context;
}
