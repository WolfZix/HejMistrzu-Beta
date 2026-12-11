const pool = require("../config/db");
const WARNING_AFTER_MS = 15 * 60 * 1000;
let isRunning = false;
const warnedOrders = new Set();

const checkPendingRefunds = async () => {
  if (isRunning) return;
  isRunning = true;

  try {
    const result = await pool.query(`
      SELECT
        id,
        payment_order_id,
        refund_started_at
      FROM orders
      WHERE refund_status = 'PROCESSING'
    `);

    const activeOrderIds = new Set(
      result.rows.map((order) => order.id)
    );

    // Usuwamy z pamięci zamówienia, których zwroty
    // nie są już przetwarzane.
    for (const orderId of warnedOrders) {
      if (!activeOrderIds.has(orderId)) {
        warnedOrders.delete(orderId);
      }
    }

    for (const order of result.rows) {
      const startedAt = order.refund_started_at
        ? new Date(order.refund_started_at).getTime()
        : null;

      if (startedAt === null || !Number.isFinite(startedAt)) {
        if (!warnedOrders.has(order.id)) {
          console.warn(
            "[WARN] Zwrot P24 nie posiada prawidłowej daty rozpoczęcia:",
            {
              orderId: order.id,
              paymentOrderId: order.payment_order_id,
              refundStartedAt: order.refund_started_at,
            }
          );

          warnedOrders.add(order.id);
        }

        continue;
      }

      const elapsedTime = Date.now() - startedAt;

      if (elapsedTime >= WARNING_AFTER_MS && !warnedOrders.has(order.id)) {
        console.warn(
          "[WARN] Zwrot P24 nadal PROCESSING po 15 minutach:",
          {
            orderId: order.id,
            paymentOrderId: order.payment_order_id,
            elapsedMinutes: Math.floor(elapsedTime / 60000),
          }
        );

        warnedOrders.add(order.id);
      }
    }
  } catch (error) {
    console.error(
      "Błąd podczas monitorowania oczekujących zwrotów:",
      error.response?.data || error.message
    );
  } finally {
    isRunning = false;
  }
};

module.exports = checkPendingRefunds;
