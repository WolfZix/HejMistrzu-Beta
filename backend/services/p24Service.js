const p24 = require("../config/p24");
const generateP24Sign = require("../utils/p24Sign");

const registerTransaction = async ({ sessionId, amount, email, description, urlReturn, urlStatus, client }) => {
  const merchantId = Number(process.env.P24_POS_ID);
  const posId = merchantId;

  if (!merchantId || !process.env.P24_API_KEY || !process.env.P24_CRC) throw new Error("Brak konfiguracji Przelewy24 w .env");
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Nieprawidłowa kwota transakcji");
  const currency = "PLN";
  const returnUrl = new URL(urlReturn);
  returnUrl.searchParams.set("sessionId", sessionId);

  // Podpis dla rejestracji transakcji.
  // Kolejność i typy pól muszą być zgodne z dokumentacją P24.
  const sign = generateP24Sign({ sessionId, merchantId, amount, currency });
  const payload = {
    merchantId,
    posId,
    sessionId,
    amount,
    currency,
    description,
    email,
    country: "PL",
    language: "pl",
    urlReturn: returnUrl.toString(),
    urlStatus,
    sign
  };

  if (client) payload.client = client;

  const response = await p24.post("/transaction/register", payload);
  const token = response.data?.data?.token;

  if (!token) throw new Error("Przelewy24 nie zwróciło tokenu transakcji");
  const paymentBaseUrl = p24.defaults.baseURL.replace("/api/v1", "");

  return { token, paymentUrl: `${paymentBaseUrl}/trnRequest/${token}` };
};

const verifyTransaction = async ({ sessionId, orderId, amount, currency = "PLN" }) => {
  const merchantId = Number(process.env.P24_POS_ID);
  const posId = merchantId;
  if (!merchantId || !process.env.P24_API_KEY || !process.env.P24_CRC) throw new Error("Brak konfiguracji Przelewy24 w .env");

  const sign = generateP24Sign({
    sessionId,
    orderId,
    amount,
    currency,
  });
  const payload = {
    merchantId,
    posId,
    sessionId,
    amount,
    currency,
    orderId,
    sign,
  };

  const response = await p24.put("/transaction/verify", payload);
  if (response.data?.data?.status !== "success") throw new Error("Przelewy24 nie potwierdziło transakcji");
  return response.data;
};

const refundTransaction = async ({
  orderId,
  sessionId,
  amount,
  requestId,
  refundsUuid,
}) => {
  if ( 
    !Number.isSafeInteger(orderId) || orderId <= 0 ||
    typeof sessionId !== "string" || !sessionId.trim() ||
    !Number.isSafeInteger(amount) || amount <= 0 ||
    typeof requestId !== "string" || !requestId.trim() || requestId.length > 45 || 
    typeof refundsUuid !== "string" || !refundsUuid.trim() || refundsUuid.length > 35
  ) {
    throw new Error("Nieprawidłowe dane zwrotu P24");
  }

  const response = await p24.post("/transaction/refund", {
    requestId,
    refundsUuid,
    refunds: [
      {
        orderId,
        sessionId,
        amount,
        description: "Zwrot za anulowane zamówienie",
      },
    ],
    urlStatus: process.env.P24_REFUND_URL_STATUS,
  });
  return response.data;
};

const getRefundByOrderId = async (orderId) => {
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    throw new Error("Nieprawidłowy orderId zwrotu P24");
  }
  try {
    const response = await p24.get(`/refund/by/orderId/${orderId}`);
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

const getTransactionBySessionId = async (sessionId) => {
  if (!sessionId) {
    throw new Error("Brak sessionId transakcji");
  }

  const response = await p24.get(`/transaction/by/sessionId/${encodeURIComponent(sessionId)}`);

  return response.data;
};

module.exports = {
  registerTransaction,
  verifyTransaction,
  refundTransaction,
  getRefundByOrderId,
  getTransactionBySessionId,
};