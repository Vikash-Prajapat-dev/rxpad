import * as React from "react";
import { cn } from "@/lib/utils";

const controlClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

function Label({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export function Field({ label, className, ...props }: React.ComponentProps<"input"> & { label: string }) {
  return (
    <Label label={label}>
      <input className={cn(controlClass, props.type === "file" && "py-1.5 text-sm", className)} {...props} />
    </Label>
  );
}

export function SelectField({
  label,
  options,
  ...props
}: React.ComponentProps<"select"> & { label: string; options: { value: string; label: string }[] }) {
  return (
    <Label label={label}>
      <select className={controlClass} {...props}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Label>
  );
}

export function TextAreaField({ label, ...props }: React.ComponentProps<"textarea"> & { label: string }) {
  return (
    <Label label={label}>
      <textarea className={cn(controlClass, "h-auto py-2")} rows={3} {...props} />
    </Label>
  );
}
