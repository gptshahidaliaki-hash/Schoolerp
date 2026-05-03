import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type AppRole } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Pencil, Trash2, Users, Loader2, Filter } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface UserItem {
  id: string;
  email: string;
  full_name: string;
  role: AppRole | null;
  national_id: string;
  employment_status: string;
  created_at: string;
}

const roleBadgeColors: Record<string, string> = {
  super_admin: "bg-foreground text-background",
  admin: "bg-primary text-primary-foreground",
  teacher: "bg-green-600 text-white",
  student: "bg-secondary text-secondary-foreground",
  parent: "bg-orange-500 text-white",
  viewer: "bg-muted text-muted-foreground border",
};

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
  viewer: "Viewer",
};

const ROLES: AppRole[] = ["super_admin", "admin", "teacher", "student", "parent", "viewer"];

export default function UserManagement() {
  const { user: currentUser, role: currentRole } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [formEmail, setFormEmail] = useState("");
  const [formName, setFormName] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState<AppRole>("student");
  const [formNationalId, setFormNationalId] = useState("");
  const [formEmploymentStatus, setFormEmploymentStatus] = useState("Active");

  const [deleteUser, setDeleteUser] = useState<UserItem | null>(null);

  const needsNationalId = formRole !== "student" && formRole !== "viewer";
  const isSuperAdmin = currentRole === "super_admin";
  const availableRoles = isSuperAdmin ? ROLES : ROLES.filter(r => r !== "super_admin");

  const callAdminApi = useCallback(async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await supabase.functions.invoke("admin-users", {
      body,
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    if (res.error) throw new Error(res.error.message);
    if (res.data?.error) throw new Error(res.data.error);
    return res.data;
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await callAdminApi({ action: "list" });
      const { data: roles } = await supabase.from("user_roles").select("user_id, role");
      const roleMap = new Map(roles?.map((r) => [r.user_id, r.role as AppRole]) ?? []);
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, national_id, employment_status");
      const nameMap = new Map(profiles?.map((p) => [p.user_id, p.full_name]) ?? []);
      const nidMap = new Map(profiles?.map((p) => [p.user_id, (p as any).national_id || ""]) ?? []);
      const empMap = new Map(profiles?.map((p) => [p.user_id, (p as any).employment_status || "Active"]) ?? []);

      const mapped: UserItem[] = (data.users ?? []).map((u: any) => ({
        id: u.id,
        email: u.email ?? "",
        full_name: nameMap.get(u.id) || u.user_metadata?.full_name || "",
        role: roleMap.get(u.id) ?? null,
        national_id: nidMap.get(u.id) ?? "",
        employment_status: empMap.get(u.id) ?? "Active",
        created_at: u.created_at,
      }));
      mapped.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setUsers(mapped);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [callAdminApi, toast]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const filteredUsers = roleFilter === "all" ? users : users.filter(u => (u.role || "none") === roleFilter);

  const openCreate = () => {
    setEditingUser(null);
    setFormEmail(""); setFormName(""); setFormPassword("");
    setFormRole("student"); setFormNationalId(""); setFormEmploymentStatus("Active");
    setDialogOpen(true);
  };

  const openEdit = (u: UserItem) => {
    if (u.role === "super_admin" && !isSuperAdmin) {
      toast({ title: "Access denied", description: "Only Super Admin can edit Super Admin users.", variant: "destructive" });
      return;
    }
    setEditingUser(u);
    setFormEmail(u.email); setFormName(u.full_name); setFormPassword("");
    setFormRole(u.role ?? "student"); setFormNationalId(u.national_id); setFormEmploymentStatus(u.employment_status);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formEmail || !formName || !formRole) {
      toast({ title: "Missing fields", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }
    if (needsNationalId && !formNationalId.trim()) {
      toast({ title: "National ID required", description: "National ID is required for this role.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editingUser) {
        await callAdminApi({ action: "update", user_id: editingUser.id, email: formEmail, full_name: formName, role: formRole, national_id: formNationalId.trim(), employment_status: formEmploymentStatus });
        toast({ title: "User updated" });
      } else {
        if (!formPassword || formPassword.length < 6) {
          toast({ title: "Password required", description: "Min 6 characters.", variant: "destructive" });
          setSaving(false); return;
        }
        await callAdminApi({ action: "create", email: formEmail, password: formPassword, full_name: formName, role: formRole, national_id: formNationalId.trim(), employment_status: formEmploymentStatus });
        toast({ title: "User created" });
      }
      setDialogOpen(false);
      fetchUsers();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteUser) return;
    if (deleteUser.role === "super_admin" && !isSuperAdmin) {
      toast({ title: "Access denied", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      await callAdminApi({ action: "delete", user_id: deleteUser.id });
      toast({ title: "User deleted" });
      setDeleteUser(null);
      fetchUsers();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-4 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Users className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">User Management</h1>
          </div>
          <Button onClick={openCreate} className="shrink-0"><Plus className="mr-2 h-4 w-4" /> Add User</Button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
        {/* Role filter */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Filter by role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {ROLES.map(r => (
                <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">{filteredUsers.length} user(s)</span>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">All Users</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : filteredUsers.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">No users found.</p>
            ) : (
              <div className="overflow-x-auto -mx-6">
                <div className="min-w-[700px] px-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>National ID</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                          <TableCell className="max-w-[160px] truncate">{u.email}</TableCell>
                          <TableCell>
                            {u.role ? (
                              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeColors[u.role] || ""}`}>
                                {roleLabels[u.role] || u.role}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">No role</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={u.employment_status === "Active" ? "outline" : u.employment_status === "On Leave" ? "secondary" : "destructive"}>
                              {u.employment_status}
                            </Badge>
                          </TableCell>
                          <TableCell>{u.national_id || "—"}</TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="icon" onClick={() => openEdit(u)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" disabled={u.id === currentUser?.id} onClick={() => setDeleteUser(u)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit User" : "Create User"}</DialogTitle>
            <DialogDescription>
              {editingUser ? "Update user information and role." : "Fill in the details to create a new user."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Full Name *</Label>
                <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="user@school.com" />
              </div>
            </div>
            {!editingUser && (
              <div className="space-y-2">
                <Label>Password *</Label>
                <PasswordInput value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="Min 6 characters" />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Role *</Label>
                <Select value={formRole} onValueChange={(v) => setFormRole(v as AppRole)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {availableRoles.map((r) => (
                      <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {formRole === "teacher" && (
                <div className="space-y-2">
                  <Label>Employment Status</Label>
                  <Select value={formEmploymentStatus} onValueChange={setFormEmploymentStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="On Leave">On Leave</SelectItem>
                      <SelectItem value="Resigned">Resigned</SelectItem>
                      <SelectItem value="Terminated">Terminated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            {needsNationalId && (
              <div className="space-y-2">
                <Label>National ID / CNIC *</Label>
                <Input value={formNationalId} onChange={(e) => setFormNationalId(e.target.value)} placeholder="Enter National ID" />
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="w-full sm:w-auto">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingUser ? "Save Changes" : "Create User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteUser} onOpenChange={(open) => !open && setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deleteUser?.full_name || deleteUser?.email}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={saving}>
              {saving ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
