const { test } = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const generateP24Sign = require("../utils/p24Sign");
const router = require("../routes/webhooks/p24");

test("Webhook zwrotu: poprawna notyfikacja ustawia status COMPLETED", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  const queryCalls = [];

  t.mock.method(pool, "query", async (sql, params) => {
    queryCalls.push({ sql, params });
    return { rows: [{ id: 65 }] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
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
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.equal(queryCalls.length, 1);
    assert.match(queryCalls[0].sql, /UPDATE orders/);
    assert.equal(queryCalls[0].params[0], "COMPLETED");
    assert.equal(queryCalls[0].params[1], payload.sessionId);
    assert.equal(queryCalls[0].params[2], payload.orderId);
    assert.equal(queryCalls[0].params[3], payload.requestId);
    assert.equal(queryCalls[0].params[4], payload.refundsUuid);
    assert.equal(queryCalls[0].params[5], payload.amount);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nieprawidłowy podpis zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
    sign: "invalid-signature",
  };

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nieprawidłowy merchantId zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 999999,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nieprawidłowa waluta zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "EUR",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nieprawidłowy status zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 2,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: brak requestId zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nieprawidłowy timestamp zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: "invalid",
    sign: "test",
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: brak refundsUuid zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
    sign: "test",
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: status 1 ustawia FAILED", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };
    return { rows: [{ id: 65 }] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 1,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.ok(queryCall);
    assert.match(queryCall.sql, /UPDATE orders/);
    assert.equal(queryCall.params[0], "FAILED");
    assert.equal(queryCall.params[1], payload.sessionId);
    assert.equal(queryCall.params[2], payload.orderId);
    assert.equal(queryCall.params[3], payload.requestId);
    assert.equal(queryCall.params[4], payload.refundsUuid);
    assert.equal(queryCall.params[5], payload.amount);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: brak pasującego zwrotu zwraca 404", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  t.mock.method(pool, "query", async () => {
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 404);
    assert.equal(
      response.body.message,
      "Nie znaleziono pasującego zwrotu"
    );
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: błąd bazy danych zwraca 500", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  t.mock.method(pool, "query", async () => {
    throw new Error("Database connection failed");
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  const originalConsoleError = console.error;
  t.mock.method(console, "error", () => {});

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 500);
    assert.equal(
      response.body.message,
      "Błąd obsługi notyfikacji zwrotu"
    );
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: ponowna notyfikacja COMPLETED jest akceptowana", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };
    return { rows: [{ id: 65 }] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.ok(queryCall);
    assert.match(queryCall.sql, /refund_status = \$1/);
    assert.equal(queryCall.params[0], "COMPLETED");
    assert.equal(queryCall.params[1], payload.sessionId);
    assert.equal(queryCall.params[2], payload.orderId);
    assert.equal(queryCall.params[3], payload.requestId);
    assert.equal(queryCall.params[4], payload.refundsUuid);
    assert.equal(queryCall.params[5], payload.amount);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nie zmienia COMPLETED na FAILED", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };

    // Symulujemy brak aktualizacji, ponieważ zwrot ma już status COMPLETED.
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 1,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 404);
    assert.ok(queryCall);
    assert.equal(queryCall.params[0], "FAILED");
    assert.match(
      queryCall.sql,
      /refund_status = 'PROCESSING' OR refund_status = \$1/
    );
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: nie zmienia FAILED na COMPLETED", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 404);
    assert.ok(queryCall);
    assert.equal(queryCall.params[0], "COMPLETED");
    assert.match(
      queryCall.sql,
      /refund_status = 'PROCESSING' OR refund_status = \$1/
    );
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: niecałkowita kwota zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949.5,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
    sign: "test",
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: SQL weryfikuje wszystkie identyfikatory i kwotę", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };
    return { rows: [{ id: 65 }] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.ok(queryCall);

    const sql = queryCall.sql;

    assert.match(sql, /payment_session_id = \$2/);
    assert.match(sql, /payment_order_id = \$3/);
    assert.match(sql, /refund_request_id = \$4/);
    assert.match(sql, /refund_uuid = \$5/);
    assert.match(sql, /ROUND\(refund_amount \* 100\) = \$6/);

    assert.deepEqual(queryCall.params, [
      "COMPLETED",
      payload.sessionId,
      payload.orderId,
      payload.requestId,
      payload.refundsUuid,
      payload.amount,
    ]);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: poprawnie obsługuje pola refunded_at i refund_error", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCall = null;

  t.mock.method(pool, "query", async (sql, params) => {
    queryCall = { sql, params };
    return { rows: [{ id: 65 }] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  payload.sign = generateP24Sign({
    orderId: payload.orderId,
    sessionId: payload.sessionId,
    refundsUuid: payload.refundsUuid,
    merchantId: payload.merchantId,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  });

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.ok(queryCall);

    assert.match(
      queryCall.sql,
      /WHEN \$1 = 'COMPLETED' THEN COALESCE\(refunded_at, NOW\(\)\)/
    );

    assert.match(
      queryCall.sql,
      /WHEN \$1 = 'FAILED' THEN 'Przelewy24 odrzuciło zwrot'/
    );

    assert.match(
      queryCall.sql,
      /ELSE NULL/
    );

    assert.equal(queryCall.params[0], "COMPLETED");
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: brak podpisu zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: niebezpieczny orderId zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: Number.MAX_SAFE_INTEGER + 1,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Date.now(),
    sign: "test",
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
test("Webhook zwrotu: niebezpieczny timestamp zwraca 400", async (t) => {
  const originalPosId = process.env.P24_POS_ID;
  process.env.P24_POS_ID = "123456";

  let queryCount = 0;

  t.mock.method(pool, "query", async () => {
    queryCount++;
    return { rows: [] };
  });

  const payload = {
    orderId: 4303933258,
    sessionId: "test-session-123",
    merchantId: 123456,
    requestId: "refund-65-test",
    refundsUuid: "12345678901234567890123456789012",
    amount: 2949,
    currency: "PLN",
    status: 0,
    timestamp: Number.MAX_SAFE_INTEGER + 1,
    sign: "test",
  };

  const response = {
    statusCode: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };

  try {
    await router.handle(
      {
        method: "POST",
        url: "/refund-status",
        body: payload,
      },
      response,
      (error) => {
        if (error) throw error;
      }
    );

    assert.equal(response.statusCode, 400);
    assert.equal(queryCount, 0);
  } finally {
    if (originalPosId === undefined) {
      delete process.env.P24_POS_ID;
    } else {
      process.env.P24_POS_ID = originalPosId;
    }
  }
});
