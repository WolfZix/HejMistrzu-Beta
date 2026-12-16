const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const p24Service = require("../services/p24Service");

const loadWorker = () => {
  const workerPath = require.resolve("../jobs/checkPendingPayments");
  delete require.cache[workerPath];
  return require(workerPath);
};
const createOrder = (overrides = {}) => ({
  id: 69,
  status: "PENDING",
  total: "29.49",
  payment_session_id: "test-session-123",
  payment_order_id: null,
  refund_status: null,
  refund_amount: null,
  refund_request_id: null,
  refund_uuid: null,
  expires_at: new Date(),
  ...overrides,
});
const createResponse = (overrides = {}) => ({
  responseCode: 0,
  data: {
    orderId: 4303985599,
    sessionId: "test-session-123",
    status: 2,
    amount: 2949,
    currency: "PLN",
    ...overrides,
  },
});

test("Worker odzyskuje opłaconą płatność bez webhooka", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    if (/SELECT/i.test(sql) && /payment_status = 'PENDING'/i.test(sql)) {
      return { rows: [createOrder()] };
    }

    if (/UPDATE orders/i.test(sql) && /payment_status = 'PAID'/i.test(sql)) {
      return {
        rows: [{
          id: 69,
          status: "PENDING",
          payment_status: "PAID",
          payment_order_id: 4303985599,
          refund_status: null,
          refund_amount: null,
        }],
      };
    }

    return { rows: [] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => createResponse()
  );

  const verifyMock = t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => ({ data: { status: "success" } })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(
    p24Service.getTransactionBySessionId.mock.calls.length,
    1
  );

  assert.equal(verifyMock.mock.calls.length, 1);

  assert.deepEqual(verifyMock.mock.calls[0].arguments[0], {
    sessionId: "test-session-123",
    orderId: 4303985599,
    amount: 2949,
    currency: "PLN",
  });

  const update = queryCalls.find((call) =>
    /payment_status = 'PAID'/i.test(call.sql)
  );

  assert.ok(update);
  assert.deepEqual(update.params, [
    4303985599,
    69,
    "test-session-123",
  ]);
});
test("Worker nie zmienia statusu, gdy transakcja nie jest opłacona", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [createOrder()] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => createResponse({ status: 0 })
  );

  const verifyMock = t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => ({ data: { status: "success" } })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(verifyMock.mock.calls.length, 0);
  assert.equal(
    queryCalls.filter((sql) => /UPDATE/i.test(sql)).length,
    0
  );
});
test("Worker odrzuca transakcję z niezgodną kwotą", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [createOrder()] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => createResponse({ amount: 1000 })
  );

  const verifyMock = t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => ({ data: { status: "success" } })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(verifyMock.mock.calls.length, 0);
  assert.equal(
    queryCalls.filter((sql) => /UPDATE/i.test(sql)).length,
    0
  );
});
test("Worker nie zmienia statusu przy błędzie połączenia z P24", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [createOrder()] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => {
      throw new Error("Connection timeout");
    }
  );

  const verifyMock = t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => ({ data: { status: "success" } })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(verifyMock.mock.calls.length, 0);
  assert.equal(
    queryCalls.filter((sql) => /UPDATE/i.test(sql)).length,
    0
  );
});
test("Worker odrzuca transakcję z niezgodnym sessionId", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [createOrder()] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => createResponse({ sessionId: "wrong-session" })
  );

  const verifyMock = t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => ({ data: { status: "success" } })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(verifyMock.mock.calls.length, 0);
  assert.equal(
    queryCalls.filter((sql) => /UPDATE/i.test(sql)).length,
    0
  );
});
test("Worker nie aktualizuje płatności, gdy verifyTransaction zgłosi błąd", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [createOrder()] };
  });

  t.mock.method(
    p24Service,
    "getTransactionBySessionId",
    async () => createResponse()
  );

  t.mock.method(
    p24Service,
    "verifyTransaction",
    async () => {
      throw new Error("Transaction verification failed");
    }
  );

  const worker = loadWorker();
  await worker();

  assert.equal(
    queryCalls.filter((sql) => /UPDATE/i.test(sql)).length,
    0
  );
});
test("Worker inicjuje zwrot dla opłaconego i anulowanego zamówienia", async (t) => {
  const queryCalls = [];

  const canceledOrder = createOrder({
    id: 70,
    status: "CANCELED",
    payment_order_id: 4303985599,
    refund_status: "PENDING",
    refund_amount: "29.49",
  });

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    if (/SELECT/i.test(sql) && /payment_status = 'PENDING'/i.test(sql)) {
      return { rows: [] };
    }

    if (
      /SELECT/i.test(sql) &&
      /payment_status = 'PAID'/i.test(sql) &&
      /status = 'CANCELED'/i.test(sql) &&
      /refund_status = 'PENDING'/i.test(sql)
    ) {
      return { rows: [canceledOrder] };
    }

    if (/UPDATE/i.test(sql) && /refund_status = 'PROCESSING'/i.test(sql)) {
      return {
        rows: [{
          ...canceledOrder,
          refund_status: "PROCESSING",
          refund_request_id: params[0],
          refund_uuid: params[1],
        }],
      };
    }

    return { rows: [] };
  });

  const refundMock = t.mock.method(
    p24Service,
    "refundTransaction",
    async ({ orderId, sessionId, amount, requestId, refundsUuid }) => ({
      data: [{
        orderId,
        sessionId,
        amount,
        status: true,
        requestId,
        refundsUuid,
      }],
    })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(refundMock.mock.calls.length, 1);

  const refundArgs = refundMock.mock.calls[0].arguments[0];

  assert.equal(refundArgs.orderId, 4303985599);
  assert.equal(refundArgs.sessionId, "test-session-123");
  assert.equal(refundArgs.amount, 2949);
  assert.ok(refundArgs.requestId);
  assert.ok(refundArgs.refundsUuid);

  assert.ok(
    queryCalls.some((call) =>
      /refund_status = 'PROCESSING'/i.test(call.sql)
    )
  );
});
test("Worker pozostawia PROCESSING po niejednoznacznym błędzie wysyłania zwrotu", async (t) => {
  const queryCalls = [];

  const canceledOrder = createOrder({
    id: 70,
    status: "CANCELED",
    payment_order_id: 4303985599,
    refund_status: "PENDING",
    refund_amount: "29.49",
  });

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });

    //TEMP
    console.log("[TEST SQL]", sql);
    console.log("[TEST PARAMS]", params);
    //

    if (/SELECT/i.test(sql) && /payment_status = 'PENDING'/i.test(sql)) return { rows: [] };

    if (
      /SELECT/i.test(sql) &&
      /payment_status = 'PAID'/i.test(sql) &&
      /status = 'CANCELED'/i.test(sql) &&
      /refund_status = 'PENDING'/i.test(sql)
    ) { return { rows: [canceledOrder] }}

    if (
      /UPDATE orders/i.test(sql) &&
      /refund_status = 'PROCESSING'/i.test(sql)
    ) {
      return {
        rows: [{
          refund_request_id: params[0],
          refund_uuid: params[1],
        }],
      };
    }

    return { rows: [] };
  });

  const refundMock = t.mock.method(
    p24Service,
    "refundTransaction",
    async () => {
      throw new Error("Connection timeout");
    }
  );

  const worker = loadWorker();
  await worker();

  //TEMP
  console.log("[TEST] refundTransaction calls:", refundMock.mock.calls.length);
  console.log("[TEST] query calls:", queryCalls.length);
  //

  assert.equal(refundMock.mock.calls.length, 1);

  assert.ok(
    queryCalls.some((call) =>
      /refund_status = 'PROCESSING'/i.test(call.sql)
    )
  );

  assert.equal(
    queryCalls.filter((call) =>
      /refund_status = 'FAILED'/i.test(call.sql)
    ).length,
    0
  );
});
test("Worker blokuje równoczesne uruchomienie w tym samym procesie", async (t) => {
  let selectCalls = 0;
  let releaseSelect;

  const selectPromise = new Promise((resolve) => {
    releaseSelect = resolve;
  });

  t.mock.method(pool, "query", async (sql) => {
    if (/SELECT/i.test(sql)) {
      selectCalls++;
      return selectPromise;
    }

    return { rows: [] };
  });

  const worker = loadWorker();

  const firstRun = worker();
  await worker();

  assert.equal(selectCalls, 1);

  releaseSelect({ rows: [] });
  await firstRun;

  assert.equal(selectCalls, 2);
});