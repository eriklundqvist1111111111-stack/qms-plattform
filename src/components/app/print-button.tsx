"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-on-fade no-print shrink-0 whitespace-nowrap">
      <Printer size={18} aria-hidden="true" /> {label}
    </button>
  );
}
