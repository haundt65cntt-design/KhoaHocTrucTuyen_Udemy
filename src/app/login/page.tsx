import type { Metadata } from "next";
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
      <LoginForm />
    </AuthShell>
  );
}
