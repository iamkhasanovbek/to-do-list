import { HomeClient } from "@/components/HomeClient";

// Страница — серверный компонент, а всё интерактивное живёт в HomeClient
export default function Home() {
  return <HomeClient />;
}
