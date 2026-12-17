import { Suspense } from "react";

// TODO(C): QR 진입 -> 혜택 수령 및 도착 확인 (POST /api/link step=arrive), 중복이면 "이미 확인됨"
async function Visit({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <h1 className="text-2xl font-bold">도착 확인 · {code}</h1>;
}

export default function VisitPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <main className="p-6">
      <Suspense fallback={<p>확인 중...</p>}>
        <Visit params={params} />
      </Suspense>
    </main>
  );
}
