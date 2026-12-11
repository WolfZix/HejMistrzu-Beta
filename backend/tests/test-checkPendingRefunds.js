const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const p24Service = require("../services/p24Service");
test("Worker ponawia zwrot, gdy P24 nie znajduje wcześniejszego zwrotu", async (t) => {
  const order = {
    id: 999,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-999",
    refund_request_id: "refund-999-test",
    refund_uuid: "test-uuid-999",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  // Symulacja zapytań do PostgreSQL.
  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      return { rows: [{ id: order.id }] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  // Symulacja braku wcześniejszego zwrotu w P24.
  t.mock.method(p24Service, "getRefundByOrderId", async () => null);

  let receivedRefundArgs = null;

  // Symulacja zaakceptowania ponowienia przez P24.
  t.mock.method(p24Service, "refundTransaction", async (args) => {
    receivedRefundArgs = args;

    return {
      data: [
        {
          orderId: order.payment_order_id,
          sessionId: order.payment_session_id,
          amount: 27499,
          status: true,
        },
      ],
    };
  });

  // Ładujemy workera dopiero po zamockowaniu zależności.
  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  // Sprawdzamy, czy worker użył właściwych danych.
  assert.deepEqual(receivedRefundArgs, {
    orderId: order.payment_order_id,
    sessionId: order.payment_session_id,
    amount: 27499,
    requestId: order.refund_request_id,
    refundsUuid: order.refund_uuid,
  });
});
test("Worker nie ponawia zwrotu, gdy nie udało się zająć próby", async (t) => {
  const order = {
    id: 1000,
    payment_order_id: 4303928287,
    payment_session_id: "TEST-SESSION-1000",
    refund_request_id: "refund-1000-test",
    refund_uuid: "test-uuid-1000",
    refund_amount: "274.99",
    refund_last_attempt_at: new Date(Date.now() - 10 * 60 * 1000),
  };

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      // Inny proces zdążył już zająć próbę.
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => null);

  let refundWasCalled = false;

  t.mock.method(p24Service, "refundTransaction", async () => {
    refundWasCalled = true;
    return { data: [] };
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(refundWasCalled, false);
});
test("Worker nie ponawia zwrotu przed upływem 5 minut", async (t) => {
  const order = {
    id: 1001,
    payment_order_id: 4303928288,
    payment_session_id: "TEST-SESSION-1001",
    refund_request_id: "refund-1001-test",
    refund_uuid: "test-uuid-1001",
    refund_amount: "274.99",
    refund_last_attempt_at: new Date(Date.now() - 2 * 60 * 1000),
  };

  let claimWasCalled = false;
  let refundWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      claimWasCalled = true;
      return { rows: [{ id: order.id }] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => null);

  t.mock.method(p24Service, "refundTransaction", async () => {
    refundWasCalled = true;
    return { data: [] };
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(claimWasCalled, false);
  assert.equal(refundWasCalled, false);
});
test("Worker prawidłowo obsługuje statusy zwrotów P24", async (t) => {
  const scenarios = [
    { status: 1, expected: "COMPLETED" },
    { status: 4, expected: "FAILED" },
    { status: 2, expected: null },
    { status: 3, expected: null },
  ];

  for (const scenario of scenarios) {
    await t.test(`Status P24 ${scenario.status}`, async (t) => {
      const order = {
        id: 2000 + scenario.status,
        payment_order_id: 4303928286,
        payment_session_id: `TEST-SESSION-${scenario.status}`,
        refund_request_id: `refund-${scenario.status}-test`,
        refund_uuid: `test-uuid-${scenario.status}`,
        refund_amount: "274.99",
        refund_last_attempt_at: null,
      };

      const updateQueries = [];

      t.mock.method(pool, "query", async (sql) => {
        if (sql.includes("SELECT")) {
          return { rows: [order] };
        }

        if (sql.includes("UPDATE orders")) {
          updateQueries.push(sql);
          return { rows: [] };
        }

        assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
      });

      t.mock.method(p24Service, "getRefundByOrderId", async () => ({
        data: {
          orderId: order.payment_order_id,
          sessionId: order.payment_session_id,
          currency: "PLN",
          refunds: [
            {
              requestId: order.refund_request_id,
              amount: 27499,
              status: scenario.status,
            },
          ],
        },
      }));

      delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

      const checkPendingRefunds = require("../jobs/checkPendingRefunds");

      await checkPendingRefunds();

      if (scenario.expected === null) {
        assert.equal(
          updateQueries.length,
          0,
          "Oczekujący zwrot nie powinien zmieniać statusu w bazie"
        );
      } else {
        assert.equal(updateQueries.length, 1);
        assert.ok(
          updateQueries[0].includes(`refund_status = '${scenario.expected}'`),
          `Oczekiwano statusu ${scenario.expected}`
        );
      }
    });
  }
});
test("Worker nie aktualizuje statusu przy niezgodnej kwocie zwrotu", async (t) => {
  const order = {
    id: 3001,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-3001",
    refund_request_id: "refund-3001-test",
    refund_uuid: "test-uuid-3001",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let updateWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      updateWasCalled = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: order.payment_order_id,
      sessionId: order.payment_session_id,
      currency: "PLN",
      refunds: [
        {
          requestId: order.refund_request_id,
          amount: 10000,
          status: 1,
        },
      ],
    },
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(
    updateWasCalled,
    false,
    "Worker nie powinien aktualizować zamówienia przy niezgodnej kwocie"
  );
});
test("Worker nie aktualizuje zamówienia, gdy nie znajduje zwrotu o odpowiednim requestId", async (t) => {
  const order = {
    id: 3002,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-3002",
    refund_request_id: "refund-3002-test",
    refund_uuid: "test-uuid-3002",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let updateWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      updateWasCalled = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: order.payment_order_id,
      sessionId: order.payment_session_id,
      currency: "PLN",
      refunds: [
        {
          requestId: "inny-request-id",
          amount: 27499,
          status: 1,
        },
      ],
    },
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(updateWasCalled, false);
});
test("Worker odrzuca odpowiedź P24 z niezgodnym sessionId", async (t) => {
  const order = {
    id: 3003,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-3003",
    refund_request_id: "refund-3003-test",
    refund_uuid: "test-uuid-3003",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let updateWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      updateWasCalled = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: order.payment_order_id,
      sessionId: "WRONG-SESSION-ID",
      currency: "PLN",
      refunds: [
        {
          requestId: order.refund_request_id,
          amount: 27499,
          status: 1,
        },
      ],
    },
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(updateWasCalled, false);
});
test("Worker odrzuca odpowiedź P24 z niezgodnym orderId", async (t) => {
  const order = {
    id: 3004,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-3003",
    refund_request_id: "refund-3003-test",
    refund_uuid: "test-uuid-3003",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let updateWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      updateWasCalled = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: 123456789,
      sessionId: order.payment_session_id,
      currency: "PLN",
      refunds: [
        {
          requestId: order.refund_request_id,
          amount: 27499,
          status: 1,
        },
      ],
    },
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(updateWasCalled, false);
});
test("Worker odrzuca odpowiedź P24 z niepoprawną walutą", async (t) => {
  const order = {
    id: 3005,
    payment_order_id: 4303928286,
    payment_session_id: "TEST-SESSION-3003",
    refund_request_id: "refund-3003-test",
    refund_uuid: "test-uuid-3003",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let updateWasCalled = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      updateWasCalled = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: order.payment_order_id,
      sessionId: order.payment_session_id,
      currency: "EUR",
      refunds: [
        {
          requestId: order.refund_request_id,
          amount: 27499,
          status: 1,
        },
      ],
    },
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(updateWasCalled, false);
});
test("Worker kontynuuje przetwarzanie kolejnych zamówień po błędzie P24", async (t) => {
  const orders = [
    {
      id: 4001,
      payment_order_id: 4303928401,
      payment_session_id: "TEST-SESSION-4001",
      refund_request_id: "refund-4001-test",
      refund_uuid: "test-uuid-4001",
      refund_amount: "100.00",
      refund_last_attempt_at: null,
    },
    {
      id: 4002,
      payment_order_id: 4303928402,
      payment_session_id: "TEST-SESSION-4002",
      refund_request_id: "refund-4002-test",
      refund_uuid: "test-uuid-4002",
      refund_amount: "200.00",
      refund_last_attempt_at: null,
    },
  ];

  const updatedOrders = [];
  const checkedOrders = [];

  t.mock.method(pool, "query", async (sql, params) => {
    if (sql.includes("SELECT")) {
      return { rows: orders };
    }

    if (sql.includes("UPDATE orders")) {
      updatedOrders.push(params[0]);
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async (orderId) => {
    checkedOrders.push(orderId);

    if (orderId === orders[0].payment_order_id) {
      const error = new Error("P24 Internal Server Error");
      error.response = {
        status: 500,
        data: { message: "Internal Server Error" },
      };
      throw error;
    }

    return {
      data: {
        orderId: orders[1].payment_order_id,
        sessionId: orders[1].payment_session_id,
        currency: "PLN",
        refunds: [
          {
            requestId: orders[1].refund_request_id,
            amount: 20000,
            status: 1,
          },
        ],
      },
    };
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.deepEqual(checkedOrders, [
    orders[0].payment_order_id,
    orders[1].payment_order_id,
  ]);

  assert.deepEqual(updatedOrders, [orders[1].id]);
});
test("Worker nie wysyła ponownie zwrotu, gdy P24 przyjęło go mimo utraty odpowiedzi", async (t) => {
  const order = {
    id: 5001,
    payment_order_id: 4303928501,
    payment_session_id: "TEST-SESSION-5001",
    refund_request_id: "refund-5001-test",
    refund_uuid: "test-uuid-5001",
    refund_amount: "274.99",
    refund_last_attempt_at: null,
  };

  let lookupCount = 0;
  let refundTransactionCalls = 0;
  const updateQueries = [];

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      updateQueries.push(sql);
      return { rows: [{ id: order.id }] };
    }

    if (sql.includes("UPDATE orders")) {
      updateQueries.push(sql);
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => {
    lookupCount++;

    if (lookupCount === 1) {
      return null;
    }

    return {
      data: {
        orderId: order.payment_order_id,
        sessionId: order.payment_session_id,
        currency: "PLN",
        refunds: [
          {
            requestId: order.refund_request_id,
            amount: 27499,
            status: 1,
          },
        ],
      },
    };
  });

  t.mock.method(p24Service, "refundTransaction", async () => {
    refundTransactionCalls++;

    const error = new Error("Connection reset");
    error.code = "ECONNRESET";
    throw error;
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  // Pierwsze uruchomienie: utrata odpowiedzi z P24.
  await checkPendingRefunds();

  assert.equal(refundTransactionCalls, 1);
  assert.equal(updateQueries.length, 1);
  assert.ok(updateQueries[0].includes("refund_last_attempt_at = NOW()"));

  // Drugie uruchomienie: P24 potwierdza wykonanie zwrotu.
  await checkPendingRefunds();

  assert.equal(lookupCount, 2);
  assert.equal(
    refundTransactionCalls,
    1,
    "Worker nie powinien wysłać drugiego żądania zwrotu"
  );

  assert.equal(updateQueries.length, 2);
  assert.ok(updateQueries[1].includes("refund_status = 'COMPLETED'"));
});
test("Worker ustawia FAILED, gdy P24 jednoznacznie odrzuca ponowienie zwrotu", async (t) => {
  const order = {
    id: 6001,
    payment_order_id: 4303928601,
    payment_session_id: "TEST-SESSION-6001",
    refund_request_id: "refund-6001-test",
    refund_uuid: "test-uuid-6001",
    refund_amount: "100.00",
    refund_last_attempt_at: null,
  };

  let failureUpdate = null;

  t.mock.method(pool, "query", async (sql, params) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      return { rows: [{ id: order.id }] };
    }

    if (sql.includes("refund_status = 'FAILED'")) {
      failureUpdate = { sql, params };
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => null);

  t.mock.method(p24Service, "refundTransaction", async () => ({
    data: [
      {
        orderId: order.payment_order_id,
        sessionId: order.payment_session_id,
        amount: 10000,
        status: false,
        message: "Refund rejected",
      },
    ],
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.ok(failureUpdate, "Worker powinien ustawić FAILED");
  assert.equal(failureUpdate.params[0], "Refund rejected");
  assert.equal(failureUpdate.params[1], order.id);
});
test("Worker nie ustawia FAILED przy nieznanym statusie odpowiedzi P24", async (t) => {
  const order = {
    id: 6002,
    payment_order_id: 4303928602,
    payment_session_id: "TEST-SESSION-6002",
    refund_request_id: "refund-6002-test",
    refund_uuid: "test-uuid-6002",
    refund_amount: "100.00",
    refund_last_attempt_at: null,
  };

  let failureUpdate = false;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      return { rows: [{ id: order.id }] };
    }

    if (sql.includes("refund_status = 'FAILED'")) {
      failureUpdate = true;
      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => null);

  t.mock.method(p24Service, "refundTransaction", async () => ({
    data: [
      {
        orderId: order.payment_order_id,
        sessionId: order.payment_session_id,
        amount: 10000,
        message: "Incomplete response",
      },
    ],
  }));

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  await checkPendingRefunds();

  assert.equal(
    failureUpdate,
    false,
    "Nieznany status nie może powodować ustawienia FAILED"
  );
});
test("Worker ponawia zapis COMPLETED po błędzie PostgreSQL bez ponownego zwrotu", async (t) => {
  const order = {
    id: 6003,
    payment_order_id: 4303928603,
    payment_session_id: "TEST-SESSION-6003",
    refund_request_id: "refund-6003-test",
    refund_uuid: "test-uuid-6003",
    refund_amount: "100.00",
    refund_last_attempt_at: null,
  };

  let databaseUpdateAttempts = 0;
  let refundTransactionCalls = 0;

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("UPDATE orders")) {
      databaseUpdateAttempts++;

      if (databaseUpdateAttempts === 1) {
        throw new Error("Simulated PostgreSQL connection failure");
      }

      return { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => ({
    data: {
      orderId: order.payment_order_id,
      sessionId: order.payment_session_id,
      currency: "PLN",
      refunds: [
        {
          requestId: order.refund_request_id,
          amount: 10000,
          status: 1,
        },
      ],
    },
  }));

  t.mock.method(p24Service, "refundTransaction", async () => {
    refundTransactionCalls++;
    throw new Error("Nie powinno być ponownego zwrotu");
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  // Pierwsza próba zapisu kończy się błędem PostgreSQL.
  await checkPendingRefunds();

  assert.equal(databaseUpdateAttempts, 1);

  // Drugie uruchomienie ponownie odczytuje status z P24.
  await checkPendingRefunds();

  assert.equal(databaseUpdateAttempts, 2);
  assert.equal(refundTransactionCalls, 0);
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

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];

  const checkPendingRefunds = require("../jobs/checkPendingRefunds");

  // Pierwsze uruchomienie zatrzymuje się na zapytaniu SELECT.
  const firstRun = checkPendingRefunds();

  // Drugie uruchomienie następuje, gdy pierwsze nadal działa.
  await checkPendingRefunds();

  assert.equal(
    selectCalls,
    1,
    "Drugie uruchomienie nie powinno wykonywać kolejnego SELECT"
  );

  // Pozwalamy pierwszemu uruchomieniu zakończyć pracę.
  releaseSelect({ rows: [] });
  await firstRun;

  assert.equal(selectCalls, 1);
});
test("Tylko jeden worker zajmuje próbę ponowienia w PostgreSQL", async (t) => {
  const order = {
    id: 7001,
    payment_order_id: 4303928701,
    payment_session_id: "TEST-SESSION-7001",
    refund_request_id: "refund-7001-test",
    refund_uuid: "test-uuid-7001",
    refund_amount: "100.00",
    refund_last_attempt_at: null,
  };

  let lookupCalls = 0;
  let claimCalls = 0;
  let refundCalls = 0;

  let releaseLookups;
  const lookupsReady = new Promise((resolve) => {
    releaseLookups = resolve;
  });

  t.mock.method(pool, "query", async (sql) => {
    if (sql.includes("SELECT")) {
      return { rows: [order] };
    }

    if (sql.includes("refund_last_attempt_at = NOW()")) {
      claimCalls++;

      // Symulacja atomowego zajęcia próby przez PostgreSQL.
      return claimCalls === 1
        ? { rows: [{ id: order.id }] }
        : { rows: [] };
    }

    assert.fail(`Nieoczekiwane zapytanie SQL: ${sql}`);
  });

  t.mock.method(p24Service, "getRefundByOrderId", async () => {
    lookupCalls++;

    if (lookupCalls === 2) {
      releaseLookups();
    }

    await lookupsReady;
    return null;
  });

  t.mock.method(p24Service, "refundTransaction", async () => {
    refundCalls++;

    return {
      data: [
        {
          orderId: order.payment_order_id,
          sessionId: order.payment_session_id,
          amount: 10000,
          status: true,
        },
      ],
    };
  });

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];
  const workerOne = require("../jobs/checkPendingRefunds");

  delete require.cache[require.resolve("../jobs/checkPendingRefunds")];
  const workerTwo = require("../jobs/checkPendingRefunds");

  await Promise.all([
    workerOne(),
    workerTwo(),
  ]);

  assert.equal(lookupCalls, 2);
  assert.equal(claimCalls, 2);
  assert.equal(
    refundCalls,
    1,
    "Tylko jeden worker powinien wysłać żądanie zwrotu"
  );
});
