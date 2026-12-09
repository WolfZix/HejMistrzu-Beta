const pool = require("../config/db");
const { getRefundByOrderId, refundTransaction } = require("../services/p24Service");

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
        refund_uuid,
        refund_amount,
        refund_last_attempt_at
      FROM orders
      WHERE refund_status = 'PROCESSING'
    `);

    for (const order of result.rows) {
      try {
        if (!order.refund_request_id || !order.refund_uuid) throw new Error(`Brak identyfikatorów zwrotu P24 dla zamówienia ${order.id}`);
        const refundData = await getRefundByOrderId(Number(order.payment_order_id));

        // Weryfikacja odpowiedzi P24 przed ewentualnym ponowieniem zwrotu.
        if (refundData) {
          if (
            Number(refundData.data?.orderId) !== Number(order.payment_order_id) ||
            refundData.data?.sessionId !== order.payment_session_id ||
            refundData.data?.currency !== "PLN"
          ) { throw new Error(`Niezgodność danych zamówienia P24: ${order.id}`) }
          if (!Array.isArray(refundData.data?.refunds)) throw new Error(`Nieprawidłowy format odpowiedzi P24: ${order.id}`)
        }

        if (!refundData || refundData.data.refunds.length === 0) {
          const lastAttempt = order.refund_last_attempt_at ? new Date(order.refund_last_attempt_at).getTime() : null;
          if (lastAttempt && Date.now() - lastAttempt < 5 * 60 * 1000) continue;

          // Zabezpieczenie przed równoczesnym ponowieniem zwrotu
          const claimResult = await pool.query(`
            UPDATE orders
            SET refund_last_attempt_at = NOW()
            WHERE id = $1
              AND refund_status = 'PROCESSING'
              AND (refund_last_attempt_at IS NULL OR refund_last_attempt_at <= NOW() - INTERVAL '5 minutes')
            RETURNING id`, [order.id]
          );

          if (claimResult.rows.length === 0) continue;
          const amount = Math.round(Number(order.refund_amount) * 100);

          if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error(`Nieprawidłowa kwota zwrotu dla zamówienia ${order.id}`);

          const retryResponse = await refundTransaction({
            orderId: Number(order.payment_order_id),
            sessionId: order.payment_session_id,
            amount,
            requestId: order.refund_request_id,
            refundsUuid: order.refund_uuid,
          });

          const retryItem = retryResponse?.data?.[0];
          if (!retryItem) throw new Error(`P24 nie zwróciło danych ponowienia zwrotu: ${order.id}`);
          if (
            Number(retryItem.orderId) !== Number(order.payment_order_id) ||
            retryItem.sessionId !== order.payment_session_id ||
            Number(retryItem.amount) !== amount
          ) {
            throw new Error(`Odpowiedź P24 nie zgadza się z danymi zamówienia: ${order.id}`);
          }

          if (retryItem.status === true) { console.log("Ponowienie zwrotu zaakceptowane przez P24:", order.id) }
          else if (retryItem.status === false) {
            await pool.query(`
              UPDATE orders
              SET refund_status = 'FAILED',
                  refund_error = $1
              WHERE id = $2 AND refund_status = 'PROCESSING'
            `, [ retryItem.message || "Przelewy24 odrzuciło ponowienie zwrotu", order.id ]);
          } else { throw new Error(`Nieznany status odpowiedzi P24 dla zamówienia ${order.id}`) }
          continue;
        }

        const refund = refundData.data?.refunds?.find((item) => item.requestId === order.refund_request_id);
        if (!refund) continue;

        // Weryfikacja kwoty zwrotu.
        const expectedAmount = Math.round(Number(order.refund_amount) * 100);

        if (Number(refund.amount) !== expectedAmount) {
          console.error("Niezgodność kwoty zwrotu P24:", order.id);
          continue;
        }

        // Status 1 - zwrot zakończony.
        if (refund.status === 1) {
          await pool.query(`
            UPDATE orders
            SET
              refund_status = 'COMPLETED',
              refunded_at = NOW(),
              refund_error = NULL
            WHERE id = $1
              AND refund_status = 'PROCESSING'
          `, [order.id]);
          console.log("Zwrot zakończony:", order.id);
        }

        // Status 4 - zwrot odrzucony.
        else if (refund.status === 4) {
          await pool.query(`
            UPDATE orders
            SET
              refund_status = 'FAILED',
              refund_error = 'Przelewy24 odrzuciło zwrot'
            WHERE id = $1
              AND refund_status = 'PROCESSING'
          `, [order.id]);
          console.log("Zwrot odrzucony:", order.id);
        }

        // Statusy 2 i 3 - zwrot nadal oczekuje.
        else if ([2, 3].includes(refund.status)) {
          continue;
        } else {
          console.error(
            `Nieznany status zwrotu P24 (${refund.status}) dla zamówienia:`,
            order.id
          );
        }
      } catch (error) {
        console.error(`Błąd sprawdzania zwrotu zamówienia ${order.id}:`, error.response?.data || error.message);
      }
    }

  } catch (error) {
    console.error("Błąd podczas sprawdzania oczekujących zwrotów:", error.response?.data || error.message);
  } finally {
    isRunning = false;
  }
};

module.exports = checkPendingRefunds;