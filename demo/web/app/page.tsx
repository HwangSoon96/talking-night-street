import Link from "next/link";

// TODO(C): GET /api/demo/state 기반으로 공간 참여 QR, 단계 이동(settle/open/finish/rain/stop/crowd), 초기화(확인창) 구성
const screens = [
  { href: "/owner", label: "사장님" },
  { href: "/guest?from=Y01", label: "손님" },
  { href: "/office", label: "상인회" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">말하는 밤골목</h1>
      <p className="text-sm opacity-70">시연 시작 화면 (로그인 없음)</p>
      <nav className="flex flex-col gap-3">
        {screens.map((s) => (
          <Link key={s.href} href={s.href} className="rounded-xl border p-4">
            {s.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
