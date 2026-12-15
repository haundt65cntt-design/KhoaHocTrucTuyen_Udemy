import { NextResponse } from "next/server";
import {
  formatVnpayDate,
  getVnpayConfig,
  signVnpayParams,
} from "../../../../lib/vnpay";

type CreateVnpayBody = {
  orderId?: unknown;
  amount?: unknown;
  orderInfo?: unknown;
  bankCode?: unknown;
  locale?: unknown;
};

export async function GET() {
  const config = getVnpayConfig();
  return NextResponse.json({
    officialSandboxConfigured: config.isOfficialSandbox,
    mode: config.isOfficialSandbox ? "official-sandbox" : "local-sandbox",
  });
}

export async function POST(request: Request) {
  let body: CreateVnpayBody;
  try {
    body = (await request.json()) as CreateVnpayBody;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu VNPAY không hợp lệ." },
      { status: 400 },
    );
  }

  const amount = Number(body.amount);
  const orderId =
    typeof body.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId) {
    return NextResponse.json(
      { error: "Thiếu mã đơn hàng để tạo thanh toán VNPAY." },
      { status: 400 },
    );
  }
  if (!Number.isFinite(amount) || amount < 5000) {
    return NextResponse.json(
      { error: "Số tiền thanh toán VNPAY tối thiểu là 5.000 ₫." },
      { status: 400 },
    );
  }

  const config = getVnpayConfig();
  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/checkout/vnpay-return`;

  const rawIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "127.0.0.1";
  const ipAddr = rawIp === "::1" ? "127.0.0.1" : rawIp;

  const createDate = formatVnpayDate(new Date());
  const expireDate = formatVnpayDate(new Date(Date.now() + 15 * 60 * 1000));
  const cleanOrderInfo =
    typeof body.orderInfo === "string" && body.orderInfo.trim()
      ? body.orderInfo.trim().slice(0, 250)
      : `Thanh toan don hang ${orderId}`;

  const vnpParams: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: config.tmnCode,
    vnp_Locale: body.locale === "en" ? "en" : "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: orderId,
    vnp_OrderInfo: cleanOrderInfo,
    vnp_OrderType: "other",
    vnp_Amount: String(Math.round(amount * 100)),
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: ipAddr,
    vnp_CreateDate: createDate,
    vnp_ExpireDate: expireDate,
  };

  if (typeof body.bankCode === "string" && body.bankCode.trim()) {
    vnpParams.vnp_BankCode = body.bankCode.trim();
  }

  const { queryString } = signVnpayParams(vnpParams, config.hashSecret);
  const targetBaseUrl = config.isOfficialSandbox
    ? config.paymentUrl
    : `${origin}/checkout/vnpay-sandbox`;

  return NextResponse.json({
    paymentUrl: `${targetBaseUrl}?${queryString}`,
    mode: config.isOfficialSandbox ? "official-sandbox" : "local-sandbox",
  });
}
