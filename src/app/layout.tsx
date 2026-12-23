import type { Metadata } from "next";
import Script from "next/script";
import EmotionRegistry from "../components/emotion-registry";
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
        <Script
          id="remove-browser-extension-attributes"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (() => {
                const clean = (root) => {
                  if (!root) return;
                  root.querySelectorAll?.("[bis_skin_checked]").forEach((node) => {
                    node.removeAttribute("bis_skin_checked");
                  });
                };

                clean(document);
                if (typeof MutationObserver === "undefined") return;

                new MutationObserver((mutations) => {
                  for (const mutation of mutations) {
                    const target = mutation.target;
                    if (target?.nodeType === 1) {
                      if (target.hasAttribute("bis_skin_checked")) {
                        target.removeAttribute("bis_skin_checked");
                      }
                      clean(target);
                    }
                  }
                }).observe(document.documentElement, {
                  subtree: true,
                  attributes: true,
                  childList: true,
                  attributeFilter: ["bis_skin_checked"],
                });
              })();
            `,
          }}
        />
        <EmotionRegistry>
          <LanguageProvider>{children}</LanguageProvider>
        </EmotionRegistry>
      </body>
    </html>
  );
}
