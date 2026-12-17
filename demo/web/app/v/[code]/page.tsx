import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ServiceScreen from "@/screens/service/ServiceScreen";

const SHOP_CODES = ["N", "S", "C", "H"];

export const metadata: Metadata = { title: "도착 확인, 말하는 밤골목" };

export function generateStaticParams() {
  return SHOP_CODES.map((code) => ({ code }));
}

async function Visit({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!SHOP_CODES.includes(code)) notFound();
  return <ServiceScreen />;
}

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense>
      <Visit params={params} />
    </Suspense>
  );
}
