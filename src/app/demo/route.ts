import { redirect } from "next/navigation";

/** Demon är inte öppen för alla (docs/demo.md): den gamla adressen leder till anmälan på startsidan. */
export async function GET() {
  redirect("/#demo");
}
