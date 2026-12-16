const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const p24Service = require("../services/p24Service");

const loadWorker = () => {
  const workerPath = require.resolve("../jobs/checkPendingRefunds");
  delete require.cache[workerPath];
  return require(workerPath);
};
const createOrder = (overrides = {}) => ({
  id: 1001,
  payment_order_id: 4303928286,
  payment_session_id: "test-session-123",
  refund_request_id: "refund-1001-test",
  refund_amount: "29.49",
  ...overrides,
});
const createResponse = (overrides = {}) => ({
  responseCode: 0,
  data: {
    orderId: 4303928286,
    sessionId: "test-session-123",
    amount: 2949,
    currency: "PLN",
    refunds: [{
      requestId: "refund-1001-test",
      amount: 2949,
      status: 1,
      description: "Zwrot za anulowane zamówienie",
    }],
    ...overrides,
  },
});
test("Worker ustawia COMPLETED po potwierdzeniu zwrotu przez P24", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () =>
    createResponse()
  );

  const worker = loadWorker();
  await worker();

  const update = queryCalls.find((call) =>
    /SET[\s\S]*refund_status = 'COMPLETED'/i.test(call.sql)
  );

  assert.ok(update);
  assert.match(update.sql, /COALESCE\(refunded_at, NOW\(\)\)/i);
  assert.deepEqual(update.params, [1001, "refund-1001-test"]);
  assert.equal(p24Service.getRefundByOrderId.mock.calls.length, 1);
});
for (const status of [2, 3]) {
  test(`Worker pozostawia PROCESSING dla statusu P24 ${status}`, async (t) => {
    const queryCalls = [];

    t.mock.method(pool, "query", async (sql, params) => {
      queryCalls.push({ sql, params });
      return { rows: [createOrder()] };
    });

    t.mock.method(p24Service, "getRefundByOrderId", async () =>
      createResponse({
        refunds: [{
          requestId: "refund-1001-test",
          amount: 2949,
          status,
        }],
      })
    );

    const worker = loadWorker();
    await worker();

    assert.equal(
      queryCalls.filter((call) => /UPDATE/i.test(call.sql)).length,
      0
    );
  });
}
test("Worker ustawia FAILED po odrzuceniu zwrotu przez P24", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () =>
    createResponse({
      refunds: [{
        requestId: "refund-1001-test",
        amount: 2949,
        status: 4,
        description: "Refund rejected",
      }],
    })
  );

  const worker = loadWorker();
  await worker();

  const update = queryCalls.find((call) =>
    /SET[\s\S]*refund_status = 'FAILED'/i.test(call.sql)
  );

  assert.ok(update);
  assert.equal(update.params[0], "Refund rejected");
  assert.equal(update.params[1], 1001);
  assert.equal(update.params[2], "refund-1001-test");
});
test("Worker nie zmienia statusu przy niezgodnym requestId", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () =>
    createResponse({
      refunds: [{
        requestId: "inny-request-id",
        amount: 2949,
        status: 1,
      }],
    })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(
    queryCalls.filter((call) => /UPDATE/i.test(call.sql)).length,
    0
  );
});
test("Worker nie zmienia statusu przy niezgodnej kwocie", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () =>
    createResponse({
      refunds: [{
        requestId: "refund-1001-test",
        amount: 1000,
        status: 1,
      }],
    })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(
    queryCalls.filter((call) => /UPDATE/i.test(call.sql)).length,
    0
  );
});
test("Worker nie zmienia statusu przy błędzie połączenia z P24", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => {
    throw new Error("Connection timeout");
  });

  const worker = loadWorker();
  await worker();

  assert.equal(
    queryCalls.filter((call) => /UPDATE/i.test(call.sql)).length,
    0
  );
});
test("Worker nie zmienia statusu przy niezgodnym sessionId", async (t) => {
  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [createOrder()] };
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () =>
    createResponse({ sessionId: "wrong-session" })
  );

  const worker = loadWorker();
  await worker();

  assert.equal(
    queryCalls.filter((call) => /UPDATE/i.test(call.sql)).length,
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

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  const worker = loadWorker();

  const firstRun = worker();
  await worker();

  assert.equal(selectCalls, 1);

  releaseSelect({ rows: [] });
  await firstRun;

  assert.equal(selectCalls, 1);
});