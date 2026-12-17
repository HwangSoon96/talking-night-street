import type { Metadata } from "next";
import ReportScreen from "@/components/ReportScreen";
import { loadAlley, loadPilot } from "@/lib/open-data";

export const metadata: Metadata = { title: "운영 결과 | 말하는 밤골목" };

export default function ReportPage() {
  return <ReportScreen alley={loadAlley()} pilot={loadPilot()} />;
}
