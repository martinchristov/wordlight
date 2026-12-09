import { Suspense } from "react";
import type { Metadata } from "next";
import SharedScreen from "@/components/SharedScreen";

export const metadata: Metadata = {
  title: "Shared text · Wordlight",
  description: "Read this text in Wordlight: tap any word to understand it in context.",
};

export default function Page({ params }: PageProps<"/s/[slug]">) {
  return (
    <Suspense>
      <SharedForSlug params={params} />
    </Suspense>
  );
}

async function SharedForSlug({ params }: { params: PageProps<"/s/[slug]">["params"] }) {
  const { slug } = await params;
  return <SharedScreen slug={slug} />;
}
