import type { Metadata } from "next";
import ServiceScreen from "@/screens/service/ServiceScreen";

export const metadata: Metadata = { title: "사장님, 말하는 밤골목" };

export default function Page() {
  return <ServiceScreen />;
}
