import "./globals.css";

export const metadata = {
  title: "H-Hub",
  description: "시간표 · 공부 타이머 · 랭킹 · 급식",
  appleWebApp: { capable: true, title: "H-Hub", statusBarStyle: "default" },
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
