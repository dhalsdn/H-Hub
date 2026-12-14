"use client";
import { useEffect, useState } from "react";
import { loadChoices, saveChoices } from "@/lib/school";

// 선택과목 고른 것 (탭끼리 공유)
export default function useChoices(user) {
  const [choices, setChoices] = useState({});
  useEffect(() => {
    const sync = () => setChoices(loadChoices(user));
    sync();
    window.addEventListener("hhub-choices", sync);
    return () => window.removeEventListener("hhub-choices", sync);
  }, [user.grade, user.cls]);
  const update = (block, idx) => {
    const next = { ...loadChoices(user), [block]: idx };
    saveChoices(user, next);
    window.dispatchEvent(new Event("hhub-choices"));
  };
  return [choices, update];
}
