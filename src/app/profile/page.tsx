import type { Metadata } from "next";
import StudentShell from "../../components/student-shell";
import ProfileContent from "./profile-content";

export const metadata: Metadata = {
  title: "Hồ sơ cá nhân | Udemy",
  description: "Cập nhật hồ sơ demo và ảnh đại diện.",
};

export default function ProfilePage() {
  return (
    <StudentShell
      title="Hồ sơ cá nhân"
      description="Cập nhật thông tin hiển thị trên hồ sơ và chứng chỉ demo."
    >
      <ProfileContent />
    </StudentShell>
  );
}
