import type { Metadata } from "next";
import { LanguageProvider } from "../i18n/language-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Udemy | Học điều mới mỗi ngày",
  description:
    "Khám phá các khóa học trực tuyến thực tiễn và phát triển kỹ năng cùng chuyên gia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
