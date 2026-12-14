"use client";
import { useEffect, useState } from "react";
import { loadChoices } from "@/lib/school";

// 선택과목 고른 것. 계정(서버)에 저장하고, 탭끼리 공유한다.
let current = {};

function broadcast() { window.dispatchEvent(new Event("hhub-choices")); }

function upload(choices) {
  return fetch("/api/choices", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choices }),
  }).catch(() => {});
}

// 로그인 정보를 불러온 뒤 한 번 호출. 예전에 이 기기에만 저장했던 선택이 있으면 서버로 옮긴다.
export function initChoices(user, serverChoices) {
  current = serverChoices || {};
  if (!Object.keys(current).length) {
    const local = loadChoices(user);
    if (Object.keys(local).length) { current = local; upload(local); }
  }
  broadcast();
}

export default function useChoices() {
  const [choices, setChoices] = useState(current);
  useEffect(() => {
    const sync = () => setChoices({ ...current });
    sync();
    window.addEventListener("hhub-choices", sync);
    return () => window.removeEventListener("hhub-choices", sync);
  }, []);
  const update = (block, idx) => {
    current = { ...current, [block]: idx };
    broadcast();
    upload(current);
  };
  return [choices, update];
}
