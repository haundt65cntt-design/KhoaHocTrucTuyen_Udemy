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
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){var remove=function(root){if(!root||!root.querySelectorAll)return;root.querySelectorAll("[bis_skin_checked]").forEach(function(el){el.removeAttribute("bis_skin_checked")});};remove(document);new MutationObserver(function(){remove(document)}).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:["bis_skin_checked"]});})();',
          }}
        />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
