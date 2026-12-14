"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Skickar ett formulär till en serveråtgärd (useActionState) utan att React tömmer fälten efteråt.
 * Med `action={...}` återställs formuläret efter varje försök, så att det man skrev försvinner när något
 * saknas. Används som `onSubmit={keepOnError(submit)}`; formuläret töms i stället för hand när det gick bra.
 */
export function keepOnError(submit: (form: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => submit(data));
  };
}
