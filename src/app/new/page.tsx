import type { Metadata } from "next";
import NewTextScreen from "@/components/NewTextScreen";

export const metadata: Metadata = { title: "New text · Wordlight" };

export default function Page() {
  return <NewTextScreen />;
}
