import type { Metadata } from "next";
import OfficeScreen from "@/screens/office/OfficeScreen";

export const metadata: Metadata = { title: "상인회 밤 기록, 말하는 밤골목" };

export default function Page() {
  return <OfficeScreen />;
}
