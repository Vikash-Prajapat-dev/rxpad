"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";

/**
 * A form bound to a server action that shows its result. Typed values are kept
 * when the action reports an error (React would otherwise clear the form).
 */
export function ActionForm({
  action,
  submitLabel,
  children,
  className,
  resetOnSuccess = false,
  maxFile,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  maxFile?: { bytes: number; message: string };
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const [localError, setLocalError] = useState<string>();
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  const error = localError ?? state.error;

  return (
    <form
      ref={ref}
      action={dispatch}
      className={cn("flex flex-col gap-3", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        // Refuse big files here: the server would reject the whole request.
        const tooBig =
          maxFile && [...data.values()].some((value) => value instanceof File && value.size > maxFile.bytes);
        setLocalError(tooBig ? maxFile.message : undefined);
        if (!tooBig) startTransition(() => dispatch(data));
      }}
    >
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!error && state.ok && (
        <p role="status" className="text-sm text-primary">
          {state.ok}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
