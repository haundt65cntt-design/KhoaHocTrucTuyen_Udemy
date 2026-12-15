import crypto from "node:crypto";

export const DEFAULT_VNPAY_SANDBOX_URL =
  "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";

export function getVnpayConfig() {
  const tmnCode = process.env.VNP_TMN_CODE?.trim() || "";
  const hashSecret = process.env.VNP_HASH_SECRET?.trim() || "";
  const paymentUrl =
    process.env.VNP_URL?.trim() || DEFAULT_VNPAY_SANDBOX_URL;
  const isOfficialSandbox = Boolean(tmnCode && hashSecret);

  return {
    isOfficialSandbox,
    tmnCode: tmnCode || "UDEMYSBX",
    hashSecret:
      hashSecret ||
      process.env.JWT_SECRET?.trim() ||
      "UDEMY_VNPAY_LOCAL_SANDBOX_SECRET",
    paymentUrl,
  };
}

export function formatVnpayDate(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
}

export function encodeVnpayValue(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, "+");
}

export function buildSortedSignData(params: Record<string, string>): string {
  const keys = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== "")
    .sort();

  return keys
    .map((key) => `${encodeURIComponent(key)}=${encodeVnpayValue(params[key])}`)
    .join("&");
}

export function signVnpayParams(
  params: Record<string, string>,
  secretKey: string,
): { queryString: string; secureHash: string } {
  const signData = buildSortedSignData(params);
  const secureHash = crypto
    .createHmac("sha512", secretKey)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  return {
    queryString: `${signData}&vnp_SecureHash=${secureHash}`,
    secureHash,
  };
}

export function verifyVnpaySignature(
  rawParams: Record<string, string>,
  secretKey: string,
): boolean {
  const receivedHash = rawParams.vnp_SecureHash;
  if (!receivedHash || typeof receivedHash !== "string") {
    return false;
  }

  const unsignedParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawParams)) {
    if (
      key.startsWith("vnp_") &&
      key !== "vnp_SecureHash" &&
      key !== "vnp_SecureHashType" &&
      value !== ""
    ) {
      unsignedParams[key] = value;
    }
  }

  const signData = buildSortedSignData(unsignedParams);
  const expectedHash = crypto
    .createHmac("sha512", secretKey)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHash.toLowerCase(), "utf-8");
  const receivedBuf = Buffer.from(receivedHash.toLowerCase(), "utf-8");
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export const VNPAY_RESPONSE_MESSAGES: Record<string, string> = {
  "00": "Giao dịch thành công.",
  "07": "Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường).",
  "09": "Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking tại ngân hàng.",
  "10": "Xác thực thông tin thẻ/tài khoản không đúng quá 3 lần.",
  "11": "Đã hết hạn chờ thanh toán. Vui lòng thực hiện lại giao dịch.",
  "12": "Thẻ/Tài khoản của khách hàng bị khóa.",
  "13": "Bạn đã nhập sai mật khẩu xác thực giao dịch (OTP).",
  "24": "Bạn đã hủy giao dịch thanh toán VNPAY.",
  "51": "Tài khoản không đủ số dư để thực hiện giao dịch.",
  "65": "Tài khoản đã vượt quá hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng thanh toán đang bảo trì.",
  "79": "Bạn đã nhập sai mật khẩu thanh toán quá số lần quy định.",
  "99": "Giao dịch thất bại hoặc bị từ chối.",
};
