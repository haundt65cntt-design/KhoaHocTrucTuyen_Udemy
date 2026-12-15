import { NextResponse } from "next/server";
import {
  formatVnpayDate,
  getVnpayConfig,
  signVnpayParams,
  verifyVnpaySignature,
  VNPAY_RESPONSE_MESSAGES,
} from "../../../../lib/vnpay";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawParams: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    rawParams[key] = value;
  });

  const config = getVnpayConfig();
  const isValidSignature = verifyVnpaySignature(rawParams, config.hashSecret);
  const responseCode = rawParams.vnp_ResponseCode || "99";
  const transactionStatus = rawParams.vnp_TransactionStatus || responseCode;
  const success =
    isValidSignature && responseCode === "00" && transactionStatus === "00";

  return NextResponse.json({
    validSignature: isValidSignature,
    success,
    responseCode,
    message: !isValidSignature
      ? "Chữ ký bảo mật VNPAY không hợp lệ."
      : VNPAY_RESPONSE_MESSAGES[responseCode] ||
        "Giao dịch không thành công. Vui lòng thử lại.",
    txnRef: rawParams.vnp_TxnRef || "",
    transactionNo: rawParams.vnp_TransactionNo || "",
    bankCode: rawParams.vnp_BankCode || "VNPAY",
    amount: Math.round((Number(rawParams.vnp_Amount) || 0) / 100),
    payDate: rawParams.vnp_PayDate || "",
  });
}

// Sign local sandbox completion callback (used when official VNP_TMN_CODE is not in .env)
export async function POST(request: Request) {
  const config = getVnpayConfig();
  if (config.isOfficialSandbox) {
    return NextResponse.json(
      { error: "Chế độ VNPAY Sandbox chính thức không dùng endpoint mô phỏng." },
      { status: 400 },
    );
  }

  let body: {
    rawParams?: Record<string, string>;
    outcome?: "success" | "cancel" | "insufficient_funds";
    bankCode?: string;
    cardNo?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const incoming = body.rawParams ?? {};
  if (!verifyVnpaySignature(incoming, config.hashSecret)) {
    return NextResponse.json(
      { error: "Chữ ký yêu cầu thanh toán VNPAY không hợp lệ." },
      { status: 400 },
    );
  }

  const responseCode =
    body.outcome === "success"
      ? "00"
      : body.outcome === "insufficient_funds"
        ? "51"
        : "24";

  const callbackParams: Record<string, string> = {
    vnp_Amount: incoming.vnp_Amount || "0",
    vnp_BankCode: body.bankCode || incoming.vnp_BankCode || "NCB",
    vnp_BankTranNo: `VNP${Date.now().toString().slice(-8)}`,
    vnp_CardType: body.bankCode === "VNPAYQR" ? "QRCODE" : "ATM",
    vnp_OrderInfo: incoming.vnp_OrderInfo || "",
    vnp_PayDate: formatVnpayDate(new Date()),
    vnp_ResponseCode: responseCode,
    vnp_TmnCode: incoming.vnp_TmnCode || config.tmnCode,
    vnp_TransactionNo: `14${Date.now().toString().slice(-6)}`,
    vnp_TransactionStatus: responseCode,
    vnp_TxnRef: incoming.vnp_TxnRef || "",
  };

  const { queryString } = signVnpayParams(callbackParams, config.hashSecret);
  const returnBase =
    incoming.vnp_ReturnUrl || `${new URL(request.url).origin}/checkout/vnpay-return`;

  return NextResponse.json({
    redirectUrl: `${returnBase}?${queryString}`,
  });
}
