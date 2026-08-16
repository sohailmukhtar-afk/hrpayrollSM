"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui";
import { createDepartmentAction, createPositionAction, createWorkplaceAction } from "@/actions/employee-actions";
import { Settings2 } from "lucide-react";

export function OrgStructureDialog({
  departments,
  positions,
  workplaces,
}: {
  departments: { id: number; name: string }[];
  positions: { id: number; title: string }[];
  workplaces: { id: number; name: string }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Settings2 className="h-4 w-4" /> Org structure
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Departments, positions &amp; workplaces</DialogTitle>
          <DialogDescription>Manage the lists used across employee records.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="departments">
          <TabsList>
            <TabsTrigger value="departments">Departments</TabsTrigger>
            <TabsTrigger value="positions">Positions</TabsTrigger>
            <TabsTrigger value="workplaces">Workplaces</TabsTrigger>
          </TabsList>
          <TabsContent value="departments">
            <ListEditor items={departments.map((d) => d.name)} action={createDepartmentAction} fieldName="name" placeholder="e.g. Finance" />
          </TabsContent>
          <TabsContent value="positions">
            <ListEditor items={positions.map((p) => p.title)} action={createPositionAction} fieldName="title" placeholder="e.g. Accountant" />
          </TabsContent>
          <TabsContent value="workplaces">
            <ListEditor items={workplaces.map((w) => w.name)} action={createWorkplaceAction} fieldName="name" placeholder="e.g. Head Office" />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function ListEditor({
  items,
  action,
  fieldName,
  placeholder,
}: {
  items: string[];
  action: (prev: { error?: string } | undefined, formData: FormData) => Promise<{ error?: string } | undefined>;
  fieldName: string;
  placeholder: string;
}) {
  const [pending, setPending] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  return (
    <div className="space-y-3">
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {items.length === 0 && <p className="text-sm text-slate-400">Nothing added yet.</p>}
        {items.map((name) => (
          <div key={name} className="rounded-md bg-slate-50 px-3 py-1.5 text-sm text-slate-700">
            {name}
          </div>
        ))}
      </div>
      <form
        ref={formRef}
        action={async (fd) => {
          setPending(true);
          await action(undefined, fd);
          formRef.current?.reset();
          setPending(false);
        }}
        className="flex gap-2"
      >
        <Input name={fieldName} placeholder={placeholder} required />
        <Button type="submit" disabled={pending} size="sm">
          Add
        </Button>
      </form>
    </div>
  );
}
