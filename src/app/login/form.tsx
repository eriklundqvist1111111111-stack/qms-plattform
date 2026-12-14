"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Messages } from "@/core/i18n";
import { login } from "./actions";

export function LoginForm({ m }: { m: Messages["login"] }) {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="glass flex flex-col gap-4 rounded-[32px] p-6">
      <h1 className="h1">{m.title}</h1>
      <div>
        <label htmlFor="email" className="label">{m.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" />
      </div>
      <div>
        <label htmlFor="password" className="label">{m.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{m.submit}</button>
    </form>
  );
}
