import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "../../components/auth-shell";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Đăng nhập | Udemy",
  description: "Đăng nhập để tiếp tục hành trình học tập của bạn.",
};

export default function LoginPage() {
  return (
    <AuthShell
      pageType="login"
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
