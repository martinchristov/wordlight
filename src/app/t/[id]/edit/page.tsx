import { Suspense } from "react";
import type { Metadata } from "next";
import EditTextScreen from "@/components/EditTextScreen";

export const metadata: Metadata = { title: "Edit text · Wordlight" };

export default function Page({ params }: PageProps<"/t/[id]/edit">) {
  return (
    <Suspense>
      <EditForId params={params} />
    </Suspense>
  );
}

async function EditForId({ params }: { params: PageProps<"/t/[id]/edit">["params"] }) {
  const { id } = await params;
  return <EditTextScreen id={id} />;
}
