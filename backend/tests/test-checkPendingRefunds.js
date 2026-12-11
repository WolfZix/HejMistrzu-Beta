const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");

const loadWorker = () => {
  const workerPath = require.resolve("../jobs/checkPendingRefunds");
  delete require.cache[workerPath];
  return require(workerPath);
};

test("Worker nie ostrzega, gdy zwrot trwa krócej niż 15 minut", async (t) => {
  const warnings = [];
  const order = {
    id: 1001,
    payment_order_id: 4303928286,
    refund_started_at: new Date(Date.now() - 10 * 60 * 1000),
  };

  const queryCalls = [];

  t.mock.method(pool, "query", async (sql) => {
    queryCalls.push(sql);
    return { rows: [order] };
  });

  t.mock.method(console, "warn", (...args) => {
    warnings.push(args);
  });

  const checkPendingRefunds = loadWorker();

  await checkPendingRefunds();

  assert.equal(warnings.length, 0);
  assert.equal(queryCalls.length, 1);
  assert.match(queryCalls[0], /refund_started_at/);
});
test("Worker ostrzega, gdy zwrot trwa co najmniej 15 minut", async (t) => {
  const warnings = [];

  const order = {
    id: 1002,
    payment_order_id: 4303928287,
    refund_started_at: new Date(Date.now() - 16 * 60 * 1000),
  };

  t.mock.method(pool, "query", async () => ({
    rows: [order],
  }));

  t.mock.method(console, "warn", (...args) => {
    warnings.push(args);
  });

  const checkPendingRefunds = loadWorker();

  await checkPendingRefunds();

  assert.equal(warnings.length, 1);
  assert.match(warnings[0][0], /15 minutach/);
  assert.equal(warnings[0][1].orderId, order.id);
  assert.equal(warnings[0][1].paymentOrderId, order.payment_order_id);
});
test("Worker ostrzega, gdy zwrot nie posiada refund_started_at", async (t) => {
  const warnings = [];

  const order = {
    id: 1003,
    payment_order_id: 4303928288,
    refund_started_at: null,
  };

  t.mock.method(pool, "query", async () => ({
    rows: [order],
  }));

  t.mock.method(console, "warn", (...args) => {
    warnings.push(args);
  });

  const checkPendingRefunds = loadWorker();

  await checkPendingRefunds();

  assert.equal(warnings.length, 1);
  assert.match(warnings[0][0], /nie posiada prawidłowej daty rozpoczęcia/);
  assert.equal(warnings[0][1].orderId, order.id);
});
test("Worker nie zmienia statusów i nie wykonuje żądań P24", async (t) => {
  const queryCalls = [];
  const warnings = [];

  const orders = [
    {
      id: 1004,
      payment_order_id: 4303928289,
      refund_started_at: new Date(Date.now() - 20 * 60 * 1000),
    },
  ];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: orders };
  });

  t.mock.method(console, "warn", (...args) => {
    warnings.push(args);
  });

  const checkPendingRefunds = loadWorker();

  await checkPendingRefunds();

  assert.equal(queryCalls.length, 1);
  assert.match(queryCalls[0].sql, /SELECT/i);

  for (const call of queryCalls) {
    assert.doesNotMatch(call.sql, /UPDATE/i);
  }

  assert.equal(warnings.length, 1);
});
test("Worker blokuje równoczesne uruchomienie w tym samym procesie", async (t) => {
  let selectCalls = 0;
  let releaseSelect;

  const selectPromise = new Promise((resolve) => {
    releaseSelect = resolve;
  });

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      selectCalls++;
      return selectPromise;
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  const checkPendingRefunds = loadWorker();

  const firstRun = checkPendingRefunds();

  await checkPendingRefunds();

  assert.equal(selectCalls, 1);

  releaseSelect({ rows: [] });
  await firstRun;

  assert.equal(selectCalls, 1);
});
