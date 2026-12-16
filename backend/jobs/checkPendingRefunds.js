const pool = require("../config/db");
const { getRefundByOrderId } = require("../services/p24Service");

let isRunning = false;

const checkPendingRefunds = async () => {
  if (isRunning) return;
  isRunning = true;

  try {
    const result = await pool.query(`
      SELECT
        id,
        payment_order_id,
        payment_session_id,
        refund_request_id,
        refund_amount
      FROM orders
      WHERE refund_status = 'PROCESSING'
    `);

    for (const order of result.rows) {
      try {
        const paymentOrderId = Number(order.payment_order_id);
        const expectedAmount = Math.round(
          Number(order.refund_amount) * 100
        );

        if (
          !Number.isSafeInteger(paymentOrderId) ||
          paymentOrderId <= 0 ||
          !order.payment_session_id ||
          !order.refund_request_id ||
          !Number.isSafeInteger(expectedAmount) ||
          expectedAmount <= 0
        ) {
          console.warn("[WARN] Nieprawidłowe dane oczekującego zwrotu:", {
            orderId: order.id,
          });
          continue;
        }

        const response = await getRefundByOrderId(paymentOrderId);
        if (!response || response.responseCode !== 0) continue;

        const refundData = response.data;

        if (
          Number(refundData?.orderId) !== paymentOrderId ||
          refundData?.sessionId !== order.payment_session_id
        ) {
          console.error("[ERROR] Niezgodność danych transakcji P24:", {
            orderId: order.id,
            paymentOrderId,
          });
          continue;
        }

        const refundItem = refundData.refunds?.find(
          (refund) => refund.requestId === order.refund_request_id
        );

        if (!refundItem) {
          console.warn("[WARN] Nie znaleziono odpowiedniego requestId:", {
            orderId: order.id,
            requestId: order.refund_request_id,
          });
          continue;
        }

        if (Number(refundItem.amount) !== expectedAmount) {
          console.error("[ERROR] Niezgodność kwoty zwrotu P24:", {
            orderId: order.id,
            expectedAmount,
            receivedAmount: refundItem.amount,
          });
          continue;
        }

        const refundStatus = Number(refundItem.status);

        if (refundStatus === 1) {
          await pool.query(`
            UPDATE orders
            SET
              refund_status = 'COMPLETED',
              refund_error = NULL,
              refunded_at = COALESCE(refunded_at, NOW())
            WHERE id = $1
              AND refund_status = 'PROCESSING'
              AND refund_request_id = $2
          `, [order.id, order.refund_request_id]);

          console.log("[P24] Zwrot zakończony:", {
            orderId: order.id,
            paymentOrderId,
            amount: expectedAmount,
          });

        } else if (refundStatus === 4) {
          await pool.query(`
            UPDATE orders
            SET
              refund_status = 'FAILED',
              refund_error = $1
            WHERE id = $2
              AND refund_status = 'PROCESSING'
              AND refund_request_id = $3
          `, [
            refundItem.description || "P24 odrzuciło zwrot",
            order.id,
            order.refund_request_id,
          ]);

          console.error("[P24] Zwrot odrzucony:", {
            orderId: order.id,
            paymentOrderId,
            description: refundItem.description,
          });

        } else if (refundStatus === 2 || refundStatus === 3) {
          console.log("[P24] Zwrot nadal oczekuje:", {
            orderId: order.id,
            paymentOrderId,
            status: refundStatus,
          });

        } else {
          console.warn("[P24] Nieznany status zwrotu:", {
            orderId: order.id,
            status: refundItem.status,
          });
        }

      } catch (error) {
        console.error("[P24] Błąd sprawdzania zwrotu:", {
          orderId: order.id,
          error: error.response?.data || error.message,
        });
      }
    }
  } catch (error) {
    console.error(
      "Błąd podczas monitorowania zwrotów P24:",
      error.response?.data || error.message
    );
  } finally {
    isRunning = false;
  }
};

module.exports = checkPendingRefunds;
