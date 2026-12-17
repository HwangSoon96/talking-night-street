import TonightScreen from "@/components/TonightScreen";
import { loadAlley } from "@/lib/open-data";

export default function TonightPage() {
  return <TonightScreen alley={loadAlley()} />;
}
