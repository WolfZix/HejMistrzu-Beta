const pool = require("../config/db");
const crypto = require("crypto");
const { getTransactionBySessionId, verifyTransaction, refundTransaction } = require("../services/p24Service");

const processPendingCanceledRefunds = async () => {
  const result = await pool.query(`
    SELECT
      id,
      total,
      payment_session_id,
      payment_order_id,
      refund_status,
      refund_amount,
      refund_request_id,
      refund_uuid
    FROM orders
    WHERE payment_status = 'PAID'
      AND status = 'CANCELED'
      AND refund_status = 'PENDING'
  `);

  for (const order of result.rows) {
    try {
      const paymentOrderId = Number(order.payment_order_id);
      const refundAmount = Math.round(Number(order.refund_amount) * 100);

      if (
        !order.payment_session_id ||
        !Number.isSafeInteger(paymentOrderId) ||
        paymentOrderId <= 0 ||
        !Number.isSafeInteger(refundAmount) ||
        refundAmount <= 0
      ) {
        console.error("[P24] Nieprawidłowe dane zaległego zwrotu:", order.id);
        continue;
      }

      const requestId = order.refund_request_id || `refund-${order.id}-${Date.now()}`;
      const refundsUuid = order.refund_uuid || crypto.randomUUID().replace(/-/g, "");

      const claimResult = await pool.query(`
        UPDATE orders
        SET
          refund_request_id = COALESCE(refund_request_id, $1),
          refund_uuid = COALESCE(refund_uuid, $2),
          refund_status = 'PROCESSING',
          refund_started_at = NOW(),
          refund_last_attempt_at = NOW()
        WHERE id = $3
          AND payment_status = 'PAID'
          AND status = 'CANCELED'
          AND refund_status = 'PENDING'
        RETURNING refund_request_id, refund_uuid
      `, [requestId, refundsUuid, order.id]);

      if (claimResult.rows.length === 0) continue;

      const refund = claimResult.rows[0];

      const response = await refundTransaction({
        orderId: paymentOrderId,
        sessionId: order.payment_session_id,
        amount: refundAmount,
        requestId: refund.refund_request_id,
        refundsUuid: refund.refund_uuid,
      });

      const item = response?.data?.[0];

      if (
        !item ||
        Number(item.orderId) !== paymentOrderId ||
        item.sessionId !== order.payment_session_id ||
        Number(item.amount) !== refundAmount
      ) {
        throw new Error("Niezgodność danych zwrotu P24");
      }

      if (item.status !== true) {
        throw new Error(item.message || "P24 nie przyjęło zwrotu");
      }

      console.log("[P24] Odzyskano inicjowanie zwrotu:", order.id);

    } catch (error) {
      console.error("[P24] Błąd odzyskiwania zwrotu:", {
        orderId: order.id,
        error: error.response?.data || error.message,
      });
    }
  }
};

let isRunning = false;

const checkPendingPayments = async () => {
  if (isRunning) return;
  isRunning = true;

  try {
    const result = await pool.query(`
      SELECT
        id,
        status,
        total,
        payment_session_id,
        payment_order_id,
        refund_status,
        refund_amount,
        refund_request_id,
        refund_uuid,
        expires_at
      FROM orders
      WHERE payment_status = 'PENDING'
        AND payment_session_id IS NOT NULL
    `);

    console.log("[P24] Zamówienia oczekujące na płatność:", result.rows.length);

    for (const order of result.rows) {
      try {
        const response = await getTransactionBySessionId(order.payment_session_id);

        if (response?.responseCode !== 0) continue;

        const transaction = response.data;

        const expectedAmount = Math.round(Number(order.total) * 100);
        const paymentOrderId = Number(transaction?.orderId);

        if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0) {
          console.error("[P24] Nieprawidłowa kwota zamówienia:", { orderId: order.id });
          continue;
        }

        if (
          transaction?.sessionId !== order.payment_session_id ||
          !Number.isSafeInteger(paymentOrderId) ||
          paymentOrderId <= 0 ||
          (order.payment_order_id !== null &&
            Number(order.payment_order_id) !== paymentOrderId) ||
          Number(transaction?.amount) !== expectedAmount ||
          transaction?.currency !== "PLN"
        ) {
          console.error("[P24] Niezgodność danych transakcji:", {
            orderId: order.id,
          });
          continue;
        }

        if (Number(transaction.status) !== 2) {
          console.log("[P24] Transakcja nie jest jeszcze opłacona:", {
            orderId: order.id,
            status: transaction.status,
          });
          continue;
        }

        await verifyTransaction({
          sessionId: order.payment_session_id,
          orderId: paymentOrderId,
          amount: expectedAmount,
          currency: "PLN",
        });

        const updateResult = await pool.query(`
          UPDATE orders
          SET
            payment_status = 'PAID',
            payment_order_id = $1,
            refund_status = CASE
              WHEN status = 'CANCELED' THEN 'PENDING'
              ELSE refund_status
            END,
            refund_amount = CASE
              WHEN status = 'CANCELED' THEN total
              ELSE refund_amount
            END
          WHERE id = $2
            AND payment_status = 'PENDING'
            AND payment_session_id = $3
          RETURNING id, status, payment_status, payment_order_id, refund_status, refund_amount
        `, [paymentOrderId, order.id, order.payment_session_id]);

        if (updateResult.rows.length > 0) {
          const paidOrder = updateResult.rows[0];

          console.log("[P24] Płatność odzyskana:", paidOrder);

          if (paidOrder.status === "CANCELED") {
            const requestId = `refund-${paidOrder.id}-${Date.now()}`;
            const refundsUuid = crypto.randomUUID().replace(/-/g, "");

            const refundResult = await pool.query(`
              UPDATE orders
              SET
                refund_request_id = $1,
                refund_uuid = $2,
                refund_status = 'PROCESSING',
                refund_started_at = NOW(),
                refund_last_attempt_at = NOW()
              WHERE id = $3
                AND refund_status IN ('PENDING', 'FAILED')
              RETURNING id, status, payment_status, payment_order_id, refund_status, refund_amount
            `, [requestId, refundsUuid, paidOrder.id]);

            if (refundResult.rows.length === 0) {
              console.warn("[P24] Nie udało się przygotować zwrotu:", paidOrder.id);
              continue;
            }

            const refund = refundResult.rows[0];
            const refundAmount = Math.round(Number(refund.refund_amount) * 100);

            if (!Number.isSafeInteger(refundAmount) || refundAmount <= 0) {
              throw new Error("Nieprawidłowa kwota zwrotu");
            }

            const refundResponse = await refundTransaction({
              orderId: paymentOrderId,
              sessionId: order.payment_session_id,
              amount: refundAmount,
              requestId: refund.refund_request_id,
              refundsUuid: refund.refund_uuid,
            });

            const refundItem = refundResponse?.data?.[0];

            if (
              !refundItem ||
              Number(refundItem.orderId) !== paymentOrderId ||
              refundItem.sessionId !== order.payment_session_id ||
              Number(refundItem.amount) !== refundAmount
            ) {
              throw new Error("Niezgodność danych zwrotu w odpowiedzi P24");
            }

            if (refundItem.status !== true) {
              await pool.query(`
                UPDATE orders
                SET
                  refund_status = 'FAILED',
                  refund_error = $1
                WHERE id = $2
                  AND refund_status = 'PROCESSING'
                  AND refund_request_id = $3
              `, [
                refundItem.message || "P24 nie przyjęło żądania zwrotu",
                paidOrder.id,
                refund.refund_request_id,
              ]);

              throw new Error(refundItem.message || "P24 nie przyjęło żądania zwrotu");
            }

            console.log("[P24] Zwrot przyjęty:", paidOrder.id);
          }
        }

        console.log("[P24] Transakcja sprawdzona:", {
          orderId: order.id,
          paymentOrderId,
          status: transaction.status,
        });

      } catch (error) {
        console.error("[P24] Błąd sprawdzania transakcji:", {
          orderId: order.id,
          error: error.response?.data || error.message,
        });
      }
    }

    await processPendingCanceledRefunds();

  } catch (error) {
    console.error(
      "[P24] Błąd sprawdzania oczekujących płatności:",
      error.response?.data || error.message
    );
  } finally {
    isRunning = false;
  }
};

module.exports = checkPendingPayments;