import { logoutAction } from "@/actions/auth-actions";
import { Button } from "@/components/ui";

export default function NoAccessPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900">No company access yet</h1>
      <p className="max-w-sm text-sm text-slate-500">
        Your account isn&apos;t assigned to any company yet. Please ask your administrator to add you as a user
        and assign a role.
      </p>
      <form action={logoutAction}>
        <Button type="submit" variant="secondary" className="mt-2">
          Sign out
        </Button>
      </form>
    </div>
  );
}
