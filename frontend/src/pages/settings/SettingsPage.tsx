import { Badge, Card } from "@/components/ui";
import { DISPLAY_TIMEZONE, SERVICE_HOURS_LABEL } from "@/constants/davao";
import { useAuthStore } from "@/store/authStore";

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">Account and system configuration overview</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card title="Current Account">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Username</dt>
              <dd className="font-medium text-slate-900">{user?.username ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email || "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Role</dt>
              <dd>
                <Badge tone="blue">{user?.role ?? "—"}</Badge>
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Transit System Defaults">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Display Timezone</dt>
              <dd className="font-medium text-slate-900">{DISPLAY_TIMEZONE}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Service Hours</dt>
              <dd className="font-medium text-slate-900">{SERVICE_HOURS_LABEL}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">API Documentation</dt>
              <dd>
                <a href="/api/docs/" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                  /api/docs/
                </a>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
