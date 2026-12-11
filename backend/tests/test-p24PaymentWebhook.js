const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const p24Service = require("../services/p24Service");
const generateP24Sign = require("../utils/p24Sign");

test("Webhook płatności: odrzucone żądanie zwrotu ustawia FAILED", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  const originalCrc = process.env.P24_CRC;
  const queryCalls = [];

  process.env.P24_POS_ID = "123456";
  process.env.P24_CRC = "test-crc";

  const requestId = "refund-65-test";
  const refundsUuid = "12345678901234567890123456789012";

  t.mock.method(p24Service, "verifyTransaction", async () => ({
    data: { status: "success" },
  }));

  t.mock.method(p24Service, "refundTransaction", async () => ({
    data: [{
      orderId: 4303933258,
      sessionId: "test-session-123",
      amount: 2949,
      status: false,
      message: "Refund rejected",
    }],
  }));

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    if (/SELECT/i.test(sql)) {
      return {
        rows: [{
          id: 65,
          total: "29.49",
          status: "CANCELED",
          payment_status: "PENDING",
          payment_order_id: null,
          refund_status: null,
          refund_amount: null,
          refund_request_id: null,
          refund_uuid: null,
        }],
      };
    }

    if (/RETURNING id, status, payment_status/i.test(sql)) {
      return {
        rows: [{
          id: 65,
          status: "CANCELED",
          payment_status: "PAID",
          payment_order_id: 4303933258,
          refund_status: "PENDING",
          refund_amount: "29.49",
        }],
      };
    }

    if (/RETURNING refund_request_id, refund_uuid/i.test(sql)) {
      return {
        rows: [{
          refund_request_id: requestId,
          refund_uuid: refundsUuid,
        }],
      };
    }

    return { rows: [] };
  });

  // Router ładujemy dopiero po zamockowaniu usług P24.
  const routerPath = require.resolve("../routes/webhooks/p24");
  delete require.cache[routerPath];
  const router = require(routerPath);

  const payload = {
    merchantId: 123456,
    posId: 123456,
    sessionId: "test-session-123",
    amount: 2949,
    originAmount: 2949,
    currency: "PLN",
    orderId: 4303933258,
    methodId: 10,
    statement: "Test payment",
  };

  payload.sign = generateP24Sign({
    merchantId: payload.merchantId,
    posId: payload.posId,
    sessionId: payload.sessionId,
    amount: payload.amount,
    originAmount: payload.originAmount,
    currency: payload.currency,
    orderId: payload.orderId,
    methodId: payload.methodId,
    statement: payload.statement,
  });

  let resolveResponse;
  const responseFinished = new Promise((resolve) => {
    resolveResponse = resolve;
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      resolveResponse();
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    await responseFinished;

    assert.equal(response.statusCode, 500);
    assert.equal(
      p24Service.verifyTransaction.mock.calls.length,
      1
    );
    assert.equal(
      p24Service.refundTransaction.mock.calls.length,
      1
    );

    const failedUpdate = queryCalls.find(
      (call) =>
        /SET refund_status = 'FAILED'/i.test(call.sql)
    );

    assert.ok(failedUpdate, "Powinno zostać wykonane UPDATE ustawiające FAILED");
    assert.equal(failedUpdate.params[0], "Refund rejected");
    assert.equal(failedUpdate.params[1], 65);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }

    if (originalCrc === undefined) {
      delete process.env.P24_CRC;
    } else {
      process.env.P24_CRC = originalCrc;
    }
  }
});
test("Webhook płatności: timeout podczas wysyłania zwrotu pozostawia PROCESSING", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  const originalCrc = process.env.P24_CRC;

  process.env.P24_POS_ID = "123456";
  process.env.P24_CRC = "test-crc";

  const queryCalls = [];

  t.mock.method(p24Service, "verifyTransaction", async () => ({
    data: { status: "success" },
  }));

  t.mock.method(p24Service, "refundTransaction", async () => {
    const error = new Error("Connection timeout");
    error.code = "ECONNRESET";
    throw error;
  });

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    if (/SELECT/i.test(sql)) {
      return {
        rows: [{
          id: 66,
          total: "29.49",
          status: "CANCELED",
          payment_status: "PENDING",
          payment_order_id: null,
          refund_status: null,
          refund_amount: null,
          refund_request_id: null,
          refund_uuid: null,
        }],
      };
    }

    if (/RETURNING id, status, payment_status/i.test(sql)) {
      return {
        rows: [{
          id: 66,
          status: "CANCELED",
          payment_status: "PAID",
          payment_order_id: 4303933258,
          refund_status: "PENDING",
          refund_amount: "29.49",
        }],
      };
    }

    if (/RETURNING refund_request_id, refund_uuid/i.test(sql)) {
      return {
        rows: [{
          refund_request_id: "refund-66-test",
          refund_uuid: "12345678901234567890123456789012",
        }],
      };
    }

    return { rows: [] };
  });

  const routerPath = require.resolve("../routes/webhooks/p24");
  delete require.cache[routerPath];
  const router = require(routerPath);

  const payload = {
    merchantId: 123456,
    posId: 123456,
    sessionId: "test-session-timeout",
    amount: 2949,
    originAmount: 2949,
    currency: "PLN",
    orderId: 4303933258,
    methodId: 10,
    statement: "Test payment",
  };

  payload.sign = generateP24Sign({
    merchantId: payload.merchantId,
    posId: payload.posId,
    sessionId: payload.sessionId,
    amount: payload.amount,
    originAmount: payload.originAmount,
    currency: payload.currency,
    orderId: payload.orderId,
    methodId: payload.methodId,
    statement: payload.statement,
  });

  let resolveResponse;
  const responseFinished = new Promise((resolve) => {
    resolveResponse = resolve;
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      resolveResponse();
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    await responseFinished;

    assert.equal(response.statusCode, 500);
    assert.equal(p24Service.verifyTransaction.mock.calls.length, 1);
    assert.equal(p24Service.refundTransaction.mock.calls.length, 1);

    const failedUpdate = queryCalls.find(
      (call) => /SET refund_status = 'FAILED'/i.test(call.sql)
    );

    assert.equal(failedUpdate, undefined);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }

    if (originalCrc === undefined) {
      delete process.env.P24_CRC;
    } else {
      process.env.P24_CRC = originalCrc;
    }
  }
});
test("Webhook płatności: ponowna notyfikacja FAILED nie inicjuje kolejnego zwrotu", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  const originalCrc = process.env.P24_CRC;

  process.env.P24_POS_ID = "123456";
  process.env.P24_CRC = "test-crc";

  const queryCalls = [];

  t.mock.method(p24Service, "verifyTransaction", async () => ({
    data: { status: "success" },
  }));

  t.mock.method(p24Service, "refundTransaction", async () => {
    throw new Error("Nie powinno dojść do ponownego zwrotu");
  });

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    return {
      rows: [{
        id: 67,
        total: "29.49",
        status: "CANCELED",
        payment_status: "PAID",
        payment_order_id: 4303933258,
        refund_status: "FAILED",
        refund_amount: "29.49",
        refund_request_id: "refund-67-test",
        refund_uuid: "12345678901234567890123456789012",
      }],
    };
  });

  const routerPath = require.resolve("../routes/webhooks/p24");
  delete require.cache[routerPath];
  const router = require(routerPath);

  const payload = {
    merchantId: 123456,
    posId: 123456,
    sessionId: "test-session-failed",
    amount: 2949,
    originAmount: 2949,
    currency: "PLN",
    orderId: 4303933258,
    methodId: 10,
    statement: "Test payment",
  };

  payload.sign = generateP24Sign({
    merchantId: payload.merchantId,
    posId: payload.posId,
    sessionId: payload.sessionId,
    amount: payload.amount,
    originAmount: payload.originAmount,
    currency: payload.currency,
    orderId: payload.orderId,
    methodId: payload.methodId,
    statement: payload.statement,
  });

  let resolveResponse;
  const responseFinished = new Promise((resolve) => {
    resolveResponse = resolve;
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      resolveResponse();
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    await responseFinished;

    assert.equal(response.statusCode, 200);
    assert.equal(p24Service.verifyTransaction.mock.calls.length, 1);
    assert.equal(p24Service.refundTransaction.mock.calls.length, 0);

    const refundInitiation = queryCalls.find(
      (call) => /refund_request_id = \$1/i.test(call.sql)
    );

    assert.equal(refundInitiation, undefined);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }

    if (originalCrc === undefined) {
      delete process.env.P24_CRC;
    } else {
      process.env.P24_CRC = originalCrc;
    }
  }
});
test("Webhook płatności: ponowna notyfikacja PROCESSING nie inicjuje kolejnego zwrotu", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  const originalCrc = process.env.P24_CRC;

  process.env.P24_POS_ID = "123456";
  process.env.P24_CRC = "test-crc";

  const queryCalls = [];

  t.mock.method(p24Service, "verifyTransaction", async () => ({
    data: { status: "success" },
  }));

  t.mock.method(p24Service, "refundTransaction", async () => {
    throw new Error("Nie powinno dojść do ponownego zwrotu");
  });

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    return {
      rows: [{
        id: 68,
        total: "29.49",
        status: "CANCELED",
        payment_status: "PAID",
        payment_order_id: 4303933258,
        refund_status: "PROCESSING",
        refund_amount: "29.49",
        refund_request_id: "refund-68-test",
        refund_uuid: "12345678901234567890123456789012",
      }],
    };
  });

  const routerPath = require.resolve("../routes/webhooks/p24");
  delete require.cache[routerPath];
  const router = require(routerPath);

  const payload = {
    merchantId: 123456,
    posId: 123456,
    sessionId: "test-session-processing",
    amount: 2949,
    originAmount: 2949,
    currency: "PLN",
    orderId: 4303933258,
    methodId: 10,
    statement: "Test payment",
  };

  payload.sign = generateP24Sign({
    merchantId: payload.merchantId,
    posId: payload.posId,
    sessionId: payload.sessionId,
    amount: payload.amount,
    originAmount: payload.originAmount,
    currency: payload.currency,
    orderId: payload.orderId,
    methodId: payload.methodId,
    statement: payload.statement,
  });

  let resolveResponse;
  const responseFinished = new Promise((resolve) => {
    resolveResponse = resolve;
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      resolveResponse();
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    await responseFinished;

    assert.equal(response.statusCode, 200);
    assert.equal(p24Service.verifyTransaction.mock.calls.length, 1);
    assert.equal(p24Service.refundTransaction.mock.calls.length, 0);

    const refundInitiation = queryCalls.find(
      (call) => /refund_request_id = \$1/i.test(call.sql)
    );

    assert.equal(refundInitiation, undefined);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }

    if (originalCrc === undefined) {
      delete process.env.P24_CRC;
    } else {
      process.env.P24_CRC = originalCrc;
    }
  }
});
