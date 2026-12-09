import { Suspense } from "react";
import ReaderScreen from "@/components/ReaderScreen";

export default function Page({ params }: PageProps<"/t/[id]">) {
  return (
    <Suspense>
      <ReaderForId params={params} />
    </Suspense>
  );
}

async function ReaderForId({ params }: { params: PageProps<"/t/[id]">["params"] }) {
  const { id } = await params;
  return <ReaderScreen id={id} />;
}
