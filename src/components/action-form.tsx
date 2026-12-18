"use client";

import { unstable_rethrow } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";

/** What a form's server action gives back when it can't go through: a sentence for the person. Nothing when it did. */
export type ActionResult = { error: string } | void;

const Pending = createContext(false);
/** True while the form this sits in is sending (components/submit-button.tsx). */
export const useFormPending = () => useContext(Pending);

/**
 * A form around a server action that can say no. A refusal ("a project needs
 * a name", "submissions just closed") shows under the form and everything
 * typed stays where it is; it used to land on the "that one broke" page.
 *
 * The action is called by hand, not through `action=`: React empties a form
 * after its action runs, which is the last thing wanted after a refusal.
 */
export function ActionForm({
  id,
  action,
  className,
  children,
}: {
  id?: string;
  action: (formData: FormData) => Promise<ActionResult>;
  className?: string;
  children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      id={id}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          try {
            const result = await action(data);
            if (result?.error) setError(result.error);
          } catch (err) {
            // A redirect arrives as a thrown error: that one is the action going through.
            unstable_rethrow(err);
            setError("That didn't go through. Check the connection and send it again; everything you typed is still here.");
          }
        });
      }}
    >
      <Pending value={pending}>{children}</Pending>
      {error && (
        <p role="alert" className="rounded-xl border border-tomato bg-cream px-4 py-3 text-sm text-tomato">
          {error}
        </p>
      )}
    </form>
  );
}
