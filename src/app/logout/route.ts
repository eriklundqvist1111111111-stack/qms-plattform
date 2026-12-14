import { redirect } from "next/navigation";
import { endSession } from "@/core/auth";

export async function POST() {
  await endSession();
  redirect("/");
}
