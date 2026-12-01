"use client";

import { useEffect, useState } from "react";
import { todayISO } from "@/lib/dates";

/** Текущая дата; сама обновляется после полуночи (проверка раз в минуту) */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const id = setInterval(() => {
      const now = todayISO();
      setToday((prev) => (prev === now ? prev : now));
    }, 60_000);
    return () => clearInterval(id);
  }, []);
  return today;
}
