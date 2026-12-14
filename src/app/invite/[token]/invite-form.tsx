"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { acceptInvitation } from "./actions";

export function InviteForm({ token, labels }: { token: string; labels: { password: string; again: string; submit: string } }) {
  const [error, action, pending] = useActionState(acceptInvitation.bind(null, token), null);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <div>
        <label htmlFor="password" className="label">{labels.password}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required className="field" />
      </div>
      <div>
        <label htmlFor="again" className="label">{labels.again}</label>
        <input id="again" name="again" type="password" autoComplete="new-password" required className="field" />
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{labels.submit}</button>
    </form>
  );
}
