import type { Metadata } from "next";
import OwnerScreen from "@/components/OwnerScreen";
import { loadAlley } from "@/lib/open-data";

export const metadata: Metadata = { title: "사장님 | 말하는 밤골목" };

export default function OwnerPage() {
  return <OwnerScreen alley={loadAlley()} />;
}
