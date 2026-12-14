"use client";
import { SUBJECTS } from "./hooks";

// 공부 시작 전에 과목 고르기 (안 골라도 됨 → "기타"로 기록)
export default function SubjectPicker({ value, onChange, dark }) {
  return (
    <div className={`subj-pick${dark ? " on-dark" : ""}`}>
      {SUBJECTS.map((s) => (
        <button key={s} className={value === s ? "on" : ""} onClick={() => onChange(value === s ? null : s)}>{s}</button>
      ))}
    </div>
  );
}
