import { Suspense } from "react";
import ManagementPage from "@/components/management-page";

type PageParams = {
  params: Promise<{ id: string }>;
};

export default function Page({ params }: PageParams) {
  return (
    <Suspense fallback={<div aria-busy="true">Đang tải khóa học...</div>}>
      <EditCoursePage params={params} />
    </Suspense>
  );
}

async function EditCoursePage({
  params,
}: PageParams) {
  const { id } = await params;
  return <ManagementPage view="instructor-course-edit" courseId={id} />;
}
