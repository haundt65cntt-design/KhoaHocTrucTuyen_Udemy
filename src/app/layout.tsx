import type { Metadata } from "next";
import Script from "next/script";
import { LanguageProvider } from "../i18n/language-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Udemy | Học điều mới mỗi ngày",
  description:
    "Khám phá các khóa học trực tuyến thực tiễn và phát triển kỹ năng cùng chuyên gia.",
};

const stripExtensionAttrsScript = `
(function() {
  var clean = function(root) {
    if (!root || !root.querySelectorAll) return;
    var nodes = root.querySelectorAll('[bis_skin_checked]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].removeAttribute('bis_skin_checked');
    }
  };
  clean(document);
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(function(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var target = mutations[i].target;
        if (target && target.nodeType === 1 && target.hasAttribute('bis_skin_checked')) {
          target.removeAttribute('bis_skin_checked');
        }
        clean(target);
      }
    }).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      childList: true,
      attributeFilter: ['bis_skin_checked']
    });
  }
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Script id="strip-extension-attrs" strategy="beforeInteractive">
          {stripExtensionAttrsScript}
        </Script>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
