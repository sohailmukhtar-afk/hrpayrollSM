import Link from "next/link";
import { Building2 } from "lucide-react";
import { Card, CardContent, EmptyState, Button } from "@/components/ui";

/**
 * Shown instead of a blank page when a page requires an active company
 * context but none is set (e.g. a platform admin who hasn't picked a
 * company to manage yet).
 */
export function NoActiveCompany({ isPlatformAdmin }: { isPlatformAdmin: boolean }) {
  return (
    <Card>
      <CardContent>
        <EmptyState
          icon={<Building2 className="h-8 w-8" />}
          title="No company selected"
          description={
            isPlatformAdmin
              ? "Choose a company to manage from the Companies page before you can view this section."
              : "You're not currently assigned to a company. Contact your administrator for access."
          }
        />
        {isPlatformAdmin && (
          <div className="flex justify-center pb-4">
            <Link href="/admin/companies">
              <Button variant="secondary">Go to Companies</Button>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
