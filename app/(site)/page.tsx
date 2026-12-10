import HomePage from "@/components/pages/HomePage";
import { roomCounts, roomPreviews } from "@/lib/home";

export default function Home() {
  return <HomePage counts={roomCounts()} previews={roomPreviews()} />;
}
