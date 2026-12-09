const express = require("express");
const router = express.Router();
const pool = require("../../config/db");
const generateP24Sign = require("../../utils/p24Sign");
const crypto = require("crypto");
const {
  verifyTransaction,
  refundTransaction,
  getRefundByOrderId,
} = require("../../services/p24Service");

router.post("/", async (req, res) => {
  try {
    const {
      merchantId,
      posId,
      sessionId,
      amount,
      originAmount,
      currency,
      orderId,
      methodId,
      statement,
      sign,
    } = req.body;

    // 1. Sprawdzenie kompletności danych
    if (
      !Number.isSafeInteger(merchantId) ||
      !Number.isSafeInteger(posId) ||
      !sessionId ||
      !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(originAmount) ||
      !currency ||
      !Number.isSafeInteger(orderId) ||
      !Number.isSafeInteger(methodId) ||
      typeof statement !== "string" ||
      typeof sign !== "string"
    ) {
      return res.status(400).json({ message: "Niekompletne lub nieprawidłowe dane notyfikacji P24" });
    }

    // 2. Sprawdzenie identyfikatora sklepu
    const expectedMerchantId = Number(process.env.P24_POS_ID);
    if (merchantId !== expectedMerchantId || posId !== expectedMerchantId) {
      return res.status(400).json({ message: "Nieprawidłowy identyfikator sklepu" })
    }

    // 3. Weryfikacja podpisu notyfikacji
    const expectedSign = generateP24Sign({
      merchantId,
      posId,
      sessionId,
      amount,
      originAmount,
      currency,
      orderId,
      methodId,
      statement,
    });
    
    //TEMP
    console.log("P24 SIGN DEBUG:", {
      expectedSign,
      receivedSign: sign,
      payload: {
        merchantId,
        posId,
        sessionId,
        amount,
        originAmount,
        currency,
        orderId,
        methodId,
        statement,
      },
    });
    //

    if (expectedSign !== sign) {
      console.error("Nieprawidłowy podpis notyfikacji P24");
      return res.status(400).json({ message: "Nieprawidłowy podpis" });
    }

    // 4. Pobranie zamówienia z naszej bazy
    const orderResult = await pool.query(`
      SELECT
        id,
        total,
        status,
        payment_status,
        payment_order_id,
        refund_status,
        refund_amount,
        refund_request_id,
        refund_uuid
      FROM orders
      WHERE payment_session_id = $1`,
      [sessionId]
    );

    if (orderResult.rows.length === 0) return res.status(404).json({ message: "Nie znaleziono zamówienia" });
    const order = orderResult.rows[0];

    // 5. Porównanie kwoty z zamówieniem
    const expectedAmount = Math.round(Number(order.total) * 100);
    if (
      !Number.isSafeInteger(expectedAmount) ||
      amount !== expectedAmount ||
      originAmount !== expectedAmount ||
      currency !== "PLN"
    ) {
      console.error("Niezgodność kwoty transakcji P24:", { sessionId, expectedAmount, amount, originAmount, currency });
      return res.status(400).json({ message: "Niezgodność danych płatności" });
    }

    // 6. Obsługa ponownej notyfikacji
    let paymentAlreadyConfirmed = false;

    if (order.payment_status === "PAID") {
      if (Number(order.payment_order_id) !== orderId) {
        return res.status(409).json({
          message: "Zamówienie posiada inną potwierdzoną transakcję",
        });
      }
      if (order.status !== "CANCELED" || !["PENDING", "FAILED", "PROCESSING"].includes(order.refund_status)) {
        return res.status(200).json({ message: "Płatność została już potwierdzona" });
      }
      paymentAlreadyConfirmed = true;
    }

    // 7. Weryfikacja transakcji bezpośrednio w P24
    await verifyTransaction({ sessionId, orderId, amount, currency });

    // 8. Aktualizacja statusu płatności
    let paidOrder;
    if (paymentAlreadyConfirmed) {
      paidOrder = order;
    } else {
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
        WHERE id = $2 AND payment_status IS DISTINCT FROM 'PAID'
        RETURNING id, status, payment_status, payment_order_id, refund_status, refund_amount
      `, [orderId, order.id]);

      if (updateResult.rows.length === 0) {
        const currentOrder = await pool.query(`
          SELECT
            id,
            status,
            payment_status,
            payment_order_id,
            refund_status,
            refund_amount,
            refund_request_id,
            refund_uuid
          FROM orders
          WHERE id = $1
        `, [order.id]);

        const current = currentOrder.rows[0];

        if (
          current?.payment_status !== "PAID" ||
          Number(current.payment_order_id) !== orderId
        ) {
          return res.status(409).json({
            message: "Nie udało się zaktualizować płatności",
          });
        }

        paidOrder = current;
      } else {
        paidOrder = updateResult.rows[0];
      }
    }

    let shouldSendRefund = false;

    // 9a. Sprawdzenie zwrotu już zarejestrowanego w P24
    if (paidOrder.status === "CANCELED" && paidOrder.refund_status === "PROCESSING") {
      if (!paidOrder.refund_request_id || !paidOrder.refund_uuid) {
        throw new Error("Brak identyfikatorów istniejącego zwrotu");
      }

      const existingRefunds = await getRefundByOrderId(orderId);
      const refundData = existingRefunds?.data;
      
      if (!Array.isArray(refundData?.refunds)) {
        throw new Error("Nieprawidłowy format listy zwrotów P24");
      }

      if (
        !refundData ||
        Number(refundData.orderId) !== orderId ||
        refundData.sessionId !== sessionId ||
        refundData.currency !== "PLN"
      ) {
        throw new Error("Niezgodność danych zwrotu pobranych z P24");
      }

      const existingRefund = refundData.refunds?.find(
        (refund) => refund.requestId === paidOrder.refund_request_id
      );

      if (!existingRefund) {
        console.log("Nie znaleziono jeszcze zwrotu w P24. Pozostawiam PROCESSING:", paidOrder.id);
      } else {
        const expectedAmount = Math.round(Number(paidOrder.refund_amount) * 100);

        if (Number(existingRefund.amount) !== expectedAmount) {
          throw new Error("Niezgodność kwoty zwrotu pobranego z P24");
        }

        if (existingRefund.status === 1) {
          await pool.query(`
            UPDATE orders
            SET refund_status = 'COMPLETED',
                refunded_at = NOW(),
                refund_error = NULL
            WHERE id = $1 AND refund_status = 'PROCESSING'
          `, [paidOrder.id]);

          paidOrder.refund_status = "COMPLETED";
        } else if (existingRefund.status === 4) {
          await pool.query(`
            UPDATE orders
            SET refund_status = 'FAILED',
                refund_error = 'Przelewy24 odrzuciło zwrot'
            WHERE id = $1 AND refund_status = 'PROCESSING'
          `, [paidOrder.id]);

          paidOrder.refund_status = "FAILED";
        } else if ([2, 3].includes(existingRefund.status)) {
          // Zwrot nadal oczekuje. Nie wysyłamy kolejnego.
        } else {
          throw new Error("Nieznany status zwrotu P24");
        }
      }
    }

    // 9b. Przygotowanie identyfikatorów zwrotu
    if (paidOrder.status === "CANCELED" && paidOrder.refund_status === "PENDING") {
      const requestId = `refund-${paidOrder.id}-${Date.now()}`;
      const refundsUuid = crypto.randomUUID().replace(/-/g, "");

      const refundResult = await pool.query(`
        UPDATE orders
        SET
          refund_request_id = $1,
          refund_uuid = $2,
          refund_status = 'PROCESSING',
          refund_last_attempt_at = NOW()
        WHERE id = $3
          AND refund_status IN ('PENDING', 'FAILED')
        RETURNING refund_request_id, refund_uuid`,
      [requestId, refundsUuid, paidOrder.id]);

      if (refundResult.rows.length === 0) throw new Error("Nie udało się przygotować identyfikatorów zwrotu");
      paidOrder.refund_request_id = refundResult.rows[0].refund_request_id;
      paidOrder.refund_uuid = refundResult.rows[0].refund_uuid;
      paidOrder.refund_status = "PROCESSING";
      shouldSendRefund = true;
    }

    // 10. Wysłanie żądania zwrotu do P24
    if (shouldSendRefund) {
      await pool.query(`
        UPDATE orders
        SET refund_last_attempt_at = NOW()
        WHERE id = $1 AND refund_status = 'PROCESSING'`,
      [paidOrder.id]);
      
      const refundAmount = Math.round(Number(paidOrder.refund_amount) * 100);
      if (!Number.isSafeInteger(refundAmount) || refundAmount <= 0) {
        throw new Error("Nieprawidłowa kwota zwrotu");
      }

      const refundResponse = await refundTransaction({
        orderId,
        sessionId,
        amount: refundAmount,
        requestId: paidOrder.refund_request_id,
        refundsUuid: paidOrder.refund_uuid,
      });

      const refundItem = refundResponse?.data?.[0];
      if (!refundItem) throw new Error("Brak danych zwrotu w odpowiedzi P24");

      if (Number(refundItem.orderId) !== orderId || refundItem.sessionId !== sessionId || Number(refundItem.amount) !== refundAmount) {
        throw new Error("Niezgodność danych zwrotu w odpowiedzi P24");
      }

      if (refundItem.status !== true) {
        await pool.query(`
          UPDATE orders
          SET refund_status = 'FAILED', refund_error = $1
          WHERE id = $2 AND refund_status = 'PROCESSING'
        `, [refundItem?.message || "P24 nie przyjęło żądania zwrotu", paidOrder.id]);
        throw new Error(refundItem?.message || "P24 nie przyjęło żądania zwrotu");
      }

      console.log("Żądanie zwrotu przyjęte przez P24:", {
        orderId: paidOrder.id,
        paymentOrderId: orderId,
        refundAmount,
      });
    }

    console.log("Płatność potwierdzona:", {
      orderId: order.id,
      paymentOrderId: orderId,
      sessionId,
      amount,
    });

    return res.status(200).json({
      message: "Płatność potwierdzona",
    });

  } catch (error) {
    console.error(
      "Błąd webhooka P24:",
      error.response?.data || error.message
    );
    return res.status(500).json({ message: "Błąd obsługi notyfikacji P24" });
  }
});

router.post("/refund-status", async (req, res) => {
  try {
    const {
      orderId,
      sessionId,
      merchantId,
      requestId,
      refundsUuid,
      amount,
      currency,
      status,
      timestamp,
      sign,
    } = req.body;

    if (
      !Number.isSafeInteger(orderId) ||
      !Number.isSafeInteger(merchantId) ||
      !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(status) ||
      !Number.isSafeInteger(timestamp) ||
      !sessionId ||
      !requestId ||
      !refundsUuid ||
      currency !== "PLN" ||
      typeof sign !== "string" ||
      ![0, 1].includes(status)
    ) {
      return res.status(400).json({ message: "Nieprawidłowe dane notyfikacji zwrotu" });
    }

    const expectedMerchantId = Number(process.env.P24_POS_ID);

    if (merchantId !== expectedMerchantId) {
      return res.status(400).json({ message: "Nieprawidłowy identyfikator sklepu" });
    }

    const expectedSign = generateP24Sign({
      orderId,
      sessionId,
      refundsUuid,
      merchantId,
      amount,
      currency,
      status,
    });

    if (expectedSign !== sign) {
      return res.status(400).json({ message: "Nieprawidłowy podpis notyfikacji zwrotu" });
    }

    const result = await pool.query(`
      UPDATE orders
      SET
        refund_status = $1,
        refunded_at = CASE
          WHEN $1 = 'COMPLETED' THEN COALESCE(refunded_at, NOW())
          ELSE refunded_at
        END,
        refund_error = CASE
          WHEN $1 = 'FAILED' THEN 'Przelewy24 odrzuciło zwrot'
          ELSE NULL
        END
      WHERE payment_session_id = $2
        AND payment_order_id = $3
        AND refund_request_id = $4
        AND refund_uuid = $5
        AND ROUND(refund_amount * 100) = $6
        AND (refund_status = 'PROCESSING' OR refund_status = $1)
      RETURNING id
    `, [
      status === 0 ? "COMPLETED" : "FAILED",
      sessionId,
      orderId,
      requestId,
      refundsUuid,
      amount,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Nie znaleziono pasującego zwrotu" });
    }

    return res.status(200).json({ message: "Notyfikacja zwrotu została obsłużona" });
  } catch (error) {
    console.error(
      "Błąd notyfikacji zwrotu P24:",
      error.response?.data || error.message
    );

    return res.status(500).json({ message: "Błąd obsługi notyfikacji zwrotu" });
  }
});

module.exports = router;