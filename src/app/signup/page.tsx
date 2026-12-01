import type { Metadata } from "next";
import AuthShell from "../../components/auth-shell";
import SignupForm from "./signup-form";

export const metadata: Metadata = {
  title: "Đăng ký | Udemy",
  description: "Tạo tài khoản để bắt đầu hành trình học tập của bạn.",
};

export default function SignupPage() {
  return (
    <AuthShell
      pageType="signup"
    >
      <SignupForm />
    </AuthShell>
  );
}
