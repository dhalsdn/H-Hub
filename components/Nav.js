"use client";

const s = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
const icons = {
  home: <svg {...s}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>,
  timer: <svg {...s}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9.5 2h5" /></svg>,
  meal: <svg {...s}><path d="M5 4c0 5 2 9 7 9s7-4 7-9M5 4l3 2 4-2 4 2 3-2M8 13l-1 7h10l-1-7" /></svg>,
  table: <svg {...s}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M8 15h.01M12 15h.01M16 15h.01" /></svg>,
  chat: <svg {...s}><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>,
  my: <svg {...s}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
};
const tabs = [["home", "홈"], ["timer", "타이머"], ["meal", "급식"], ["table", "시간표"], ["chat", "톡방"], ["my", "마이"]];

export default function Nav({ tab, setTab }) {
  return (
    <nav className="nav">
      <div className="nav-brand">H-Hub</div>
      {tabs.map(([k, label]) => (
        <button key={k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); window.scrollTo(0, 0); }}>
          <span className="ic">{icons[k]}</span>{label}
        </button>
      ))}
    </nav>
  );
}
