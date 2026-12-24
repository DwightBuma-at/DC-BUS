import { zodResolver } from "@hookform/resolvers/zod";
import { Bus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Input } from "@/components/ui";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await authService.login(values);
      setAuth(res.access, res.refresh, res.user);
      navigate("/", { replace: true });
    } catch {
      setServerError("Invalid username or password. Try admin / admin123 for demo.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Bus className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">DC Bus Operations</h1>
            <p className="text-xs text-slate-500">Davao City Interim Bus Service</p>
          </div>
        </div>

        {serverError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Username"
            autoComplete="username"
            placeholder="admin"
            error={errors.username?.message}
            {...register("username")}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register("password")}
          />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">Sample Dev Accounts:</p>
          <p>Admin: admin / admin123 • Dispatcher: dispatcher / dispatcher123</p>
        </div>

        <div className="mt-4 text-center">
          <Link to="/public" className="text-xs font-medium text-blue-600 hover:underline">
            View Public Commuter Live Map (no login required) →
          </Link>
        </div>
      </div>
    </div>
  );
}
