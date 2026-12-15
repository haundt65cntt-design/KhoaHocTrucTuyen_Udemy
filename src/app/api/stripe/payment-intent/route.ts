import { NextResponse } from "next/server";

type CreateIntentBody = {
  amount?: unknown;
  courseTitles?: unknown;
  courseIds?: unknown;
  buyerName?: unknown;
  buyerEmail?: unknown;
  billingCountry?: unknown;
  couponCode?: unknown;
};

export async function GET() {
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || "";
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
  const configured = Boolean(
    publishableKey.startsWith("pk_") && secretKey.startsWith("sk_"),
  );

  return NextResponse.json({
    configured,
    publishableKey: configured ? publishableKey : null,
  });
}

export async function POST(request: Request) {
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || "";
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";

  if (!secretKey.startsWith("sk_") || !publishableKey.startsWith("pk_")) {
    return NextResponse.json(
      {
        error:
          "Chưa cấu hình STRIPE_SECRET_KEY và NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY trong file .env.",
      },
      { status: 400 },
    );
  }

  let body: CreateIntentBody;
  try {
    body = (await request.json()) as CreateIntentBody;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu thanh toán không hợp lệ." },
      { status: 400 },
    );
  }

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 15000) {
    return NextResponse.json(
      { error: "Số tiền thanh toán Stripe tối thiểu là 15.000 ₫." },
      { status: 400 },
    );
  }

  const courseTitles = Array.isArray(body.courseTitles)
    ? body.courseTitles.filter((item): item is string => typeof item === "string")
    : [];
  const courseIds = Array.isArray(body.courseIds)
    ? body.courseIds.filter((item): item is number => typeof item === "number")
    : [];

  const params = new URLSearchParams();
  params.set("amount", String(Math.round(amount)));
  params.set("currency", "vnd");
  params.set("automatic_payment_methods[enabled]", "true");
  params.set(
    "description",
    courseTitles.length > 0
      ? `Udemy Order: ${courseTitles.join(", ").slice(0, 450)}`
      : "Udemy Course Purchase",
  );

  if (
    typeof body.buyerEmail === "string" &&
    body.buyerEmail.includes("@")
  ) {
    params.set("receipt_email", body.buyerEmail.trim());
    params.set("metadata[buyerEmail]", body.buyerEmail.trim());
  }
  if (typeof body.buyerName === "string" && body.buyerName.trim()) {
    params.set("metadata[buyerName]", body.buyerName.trim());
  }
  if (typeof body.billingCountry === "string" && body.billingCountry.trim()) {
    params.set("metadata[billingCountry]", body.billingCountry.trim());
  }
  if (typeof body.couponCode === "string" && body.couponCode.trim()) {
    params.set("metadata[couponCode]", body.couponCode.trim());
  }
  if (courseIds.length > 0) {
    params.set("metadata[courseIds]", courseIds.join(","));
  }

  try {
    const stripeResponse = await fetch(
      "https://api.stripe.com/v1/payment_intents",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        cache: "no-store",
      },
    );

    const stripeData = (await stripeResponse.json()) as {
      id?: string;
      client_secret?: string;
      amount?: number;
      error?: { message?: string };
    };

    if (!stripeResponse.ok || !stripeData.client_secret) {
      return NextResponse.json(
        {
          error:
            stripeData.error?.message ||
            "Không thể khởi tạo giao dịch với Stripe API.",
        },
        { status: stripeResponse.status || 502 },
      );
    }

    return NextResponse.json({
      clientSecret: stripeData.client_secret,
      paymentIntentId: stripeData.id,
      amount: stripeData.amount,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi kết nối tới máy chủ Stripe API." },
      { status: 502 },
    );
  }
}
