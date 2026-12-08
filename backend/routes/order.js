const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { v4: uuidv4 } = require("uuid");
const verifyToken = require("../middleware/verifyToken");
const requireAdmin = require("../middleware/requireAdmin");
const jwt = require("jsonwebtoken");
const { registerTransaction } = require("../services/p24Service");

const deliveryPrice = (deliveryMethod) => {
  return deliveryMethod === "InPost Paczkomat 24/7" ? 16.99
  : deliveryMethod === "InPost Paczkomat Pobranie" ? 20.66
  : deliveryMethod === "InPost Kurier" ? 19.99
  : deliveryMethod === "InPost Kurier Pobranie" ? 27.07
  : deliveryMethod === "Odbiór Osobisty" ? 0 : null
}

const validateOrder = (name, surname, email, phone, country, address, city, postalCode, deliveryMethod, paymentMethod, inPostPoint, items) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const postalCodeRegex = /^\d{2}-\d{3}$/;
    const phoneRegex = /^(?:(?:\+48)?\d{9}|\+48 \d{3} \d{3} \d{3}|\d{3} \d{3} \d{3})$/;

    if (!name || !surname || !email || !phone || !country || !address || !city || !postalCode) return false;
    if (!deliveryMethod || !paymentMethod) return false;
    if (
      deliveryMethod !== "InPost Kurier" &&
      deliveryMethod !== "InPost Kurier Pobranie" &&
      deliveryMethod !== "Odbiór Osobisty" &&
      !inPostPoint
    ) return false;
    if 
    ((
      deliveryMethod === "InPost Paczkomat 24/7" ||
      deliveryMethod === "InPost Kurier"
    ) &&
      paymentMethod === "Płatność przy odbiorze"
    ) return false;
    if (!emailRegex.test(email)) return false;
    if (!phoneRegex.test(phone.trim()))  return false;
    if (!postalCodeRegex.test(postalCode)) return false;
    if (
      deliveryMethod !== "InPost Paczkomat 24/7" &&
      deliveryMethod !== "InPost Kurier" &&
      deliveryMethod !== "InPost Paczkomat Pobranie" &&
      deliveryMethod !== "InPost Kurier Pobranie" &&
      deliveryMethod !== "Odbiór Osobisty"
    ) return false;
    if (
      paymentMethod !== "Przelewy24" &&
      paymentMethod !== "Karta Kredytowa" &&
      paymentMethod !== "Google Pay" &&
      paymentMethod !== "BLIK" &&
      paymentMethod !== "Płatność przy odbiorze"
    ) return false;
    if (name.length > 50) return false;
    if (surname.length > 50) return false;
    if (email.length > 254) return false;
    if (country.length > 100) return false;
    if (address.length > 150) return false;
    if (city.length > 100) return false;
    if (!Array.isArray(items) || items.length === 0) return false;
    return true;
  };

router.post("/", async (req, res) => {
  let userId = null;
  const authHeader = req.headers.authorization;

  if (authHeader) {
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({
        message: "Nieprawidłowy token",
      });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      userId = decoded.id;
    } catch (error) {
      return res.status(401).json({
        message: "Nieprawidłowy token",
      });
    }
  }

  const {
    name,
    surname,
    email,
    phone,
    country,
    address,
    city,
    postalCode,
    deliveryMethod,
    paymentMethod,
    inPostPoint,
    items,
  } = req.body;

  const isValid = validateOrder(
    name,
    surname,
    email,
    phone,
    country,
    address,
    city,
    postalCode,
    deliveryMethod,
    paymentMethod,
    inPostPoint,
    items
  );

  if (!isValid) {
    return res.status(400).json({
      message: "Nieprawidłowe dane zamówienia",
    });
  }

  const requiresP24 = paymentMethod !== "Płatność przy odbiorze";
  const shippingPrice = deliveryPrice(deliveryMethod);
  let subtotal = 0;
  const products = [];

  for (const item of items) {
    let product;
    if (item.variationId) {
      product = await pool.query(`
        SELECT
          pv.id,
          pv.woocommerce_id,
          pv.product_id,
          pv.name,
          pv.price,
          pv.stock_quantity,
          pv.stock_status
        FROM product_variations pv
        WHERE pv.woocommerce_id = $1`,
        [item.variationId]
      );
    } else {
      product = await pool.query(`
        SELECT
          id,
          woocommerce_id,
          id AS product_id,
          name,
          price,
          stock_quantity,
          stock_status
        FROM products
        WHERE woocommerce_id = $1`,
        [item.id]
      );
    }

    if (product.rows.length === 0) {
      return res.status(400).json({
        message: `${
          item.variationId ? `Wariant ${item.variationId}` : `Produkt ${item.id}`
        } nie istnieje w bazie danych`,
      });
    }

    if (
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      return res.status(400).json({ message: "Nieprawidłowa ilość produktu" });
    }

    if (product.rows[0].stock_quantity < item.quantity) {
      return res.status(400).json({ message: "Niewystarczająca ilość produktu na stanie magazynowym sklepu" });
    }

    products.push({ item, product: product.rows[0] });
    subtotal += Number(product.rows[0].price) * item.quantity;
  }

  const total = Number((subtotal + shippingPrice).toFixed(2));
  const expiresAt = requiresP24 ? new Date(Date.now() + 15 * 60 * 1000) : null;
  const sessionId = uuidv4();
  const inPostPointName = inPostPoint === null ? null : inPostPoint.name;
  const inPostPointAddress = inPostPoint === null ? null : inPostPoint.address;
  const inPostPointCity = inPostPoint === null ? null : inPostPoint.city;
  const inPostPointPostalCode = inPostPoint === null ? null : inPostPoint.postalCode;
  let client;
  let orderId;

  // 1. Utworzenie zamówienia i rezerwacja produktów
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const order = await client.query(`
      INSERT INTO orders (
        user_id,
        customer_name,
        customer_surname,
        email,
        phone,
        country,
        address,
        city,
        postal_code,
        delivery_method,
        payment_method,
        inpost_point_name,
        inpost_point_address,
        inpost_point_city,
        inpost_point_postal_code,
        subtotal,
        shipping_price,
        total,
        expires_at,
        payment_session_id
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
      )
      RETURNING id`,
      [
        userId,
        name,
        surname,
        email,
        phone,
        country,
        address,
        city,
        postalCode,
        deliveryMethod,
        paymentMethod,
        inPostPointName,
        inPostPointAddress,
        inPostPointCity,
        inPostPointPostalCode,
        subtotal,
        shippingPrice,
        total,
        expiresAt,
        sessionId,
      ]
    );

    orderId = order.rows[0].id;
    for (const { item, product } of products) {
      await client.query(`
        INSERT INTO order_items (
          order_id,
          product_id,
          variation_id,
          woocommerce_id,
          product_name,
          price,
          quantity
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          orderId,
          item.variationId ? product.product_id : product.id,
          item.variationId ? product.id : null,
          product.woocommerce_id,
          product.name,
          product.price,
          item.quantity,
        ]
      );

      let stockUpdate;
      if (item.variationId) {
        stockUpdate = await client.query(`
          UPDATE product_variations
          SET stock_quantity = stock_quantity - $1
          WHERE id = $2
            AND stock_quantity >= $1
          RETURNING id`,
          [item.quantity, product.id]
        );
      } else {
        stockUpdate = await client.query(`
          UPDATE products
          SET stock_quantity = stock_quantity - $1
          WHERE id = $2
            AND stock_quantity >= $1
          RETURNING id`,
          [item.quantity, product.id]
        );
      }
      if (stockUpdate.rowCount === 0) throw new Error(`Brak wystarczającego stanu magazynowego: ${product.name}`);
    }
    await client.query("COMMIT");
  } catch (error) {
    if (client) {
      try { await client.query("ROLLBACK")}
      catch (rollbackError) { console.error("Błąd ROLLBACK:", rollbackError) }
    }
    console.error("Błąd podczas tworzenia zamówienia:", error);
    return res.status(500).json({ message: "Wystąpił błąd podczas tworzenia zamówienia" });
  } finally { if (client) client.release() }

  // 2. Rejestracja płatności w Przelewy24
  if (requiresP24) {
    try {
      if (!process.env.P24_URL_RETURN || !process.env.P24_URL_STATUS) {
        throw new Error("Brak adresów URL P24 w pliku .env");
      }
      const amount = Math.round(total * 100);
      const { paymentUrl } = await registerTransaction({
        sessionId,
        amount,
        email,
        description: `Zamówienie HejMistrzu #${orderId}`,
        urlReturn: process.env.P24_URL_RETURN,
        urlStatus: process.env.P24_URL_STATUS,
        client: req.ip,
      });

      return res.status(201).json({
        message: `Zamówienie #${orderId} otrzymane`,
        sessionId,
        paymentUrl,
      });
    } catch (error) {
      console.error(
        "Błąd rejestracji płatności P24:",
        error.response?.data || error.message
      );

      try {
        await pool.query(`
          UPDATE orders
          SET status = 'CANCELED'
          WHERE id = $1 AND status = 'PENDING' AND payment_status = 'PENDING'`,
          [orderId]
        );
      } catch (cancelError) {
        console.error(`Nie udało się anulować zamówienia #${orderId}:`, cancelError);
      }

      return res.status(502).json({
        message: "Nie udało się rozpocząć płatności. Spróbuj ponownie złożyć zamówienie.",
      });
    }
  }

  // 3. Zamówienie z płatnością przy odbiorze
  return res.status(201).json({
    message: `Zamówienie #${orderId} otrzymane`,
    sessionId,
    paymentUrl: null,
  });
});

router.get("/:sessionId/status", async (req, res) => {
  try {
    const { sessionId } = req.params;
    const result = await pool.query(`
      SELECT id, status, payment_status
      FROM orders
      WHERE payment_session_id = $1`,
      [sessionId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Nie znaleziono zamówienia",
      });
    }

    return res.status(200).json({
      success: true,
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Błąd pobierania statusu zamówienia:", error);
    return res.status(500).json({
      success: false,
      message: "Nie udało się pobrać statusu zamówienia",
    });
  }
});

router.get("/myOrders", verifyToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        o.id,
        o.created_at,
        o.status,
        o.payment_status,
        o.total,
        COALESCE(
          json_agg(
            json_build_object(
              'product_name', oi.product_name,
              'quantity', oi.quantity,
              'price', oi.price
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.user_id = $1
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 5
    `, [req.user.id]);

    res.status(200).json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Błąd pobierania zamówień użytkownika:", error);

    res.status(500).json({
      success: false,
      message: "Nie udało się pobrać zamówień",
    });
  }
});

router.get("/admin", verifyToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        o.id,
        o.customer_name,
        o.customer_surname,
        o.email,
        o.phone,
        o.company_name,
        o.nip,
        o.country,
        o.address,
        o.city,
        o.postal_code,
        o.delivery_method,
        o.payment_method,
        o.inpost_point_name,
        o.inpost_point_address,
        o.inpost_point_city,
        o.inpost_point_postal_code,
        o.subtotal,
        o.shipping_price,
        o.total,
        o.status,
        o.payment_status,
        o.refund_status,
        o.refund_amount,
        o.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'product_id', oi.product_id,
              'woocommerce_id', oi.woocommerce_id,
              'variation_id', oi.variation_id,
              'product_name', oi.product_name,
              'quantity', oi.quantity,
              'price', oi.price
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `);

    res.status(200).json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Błąd pobierania zamówień administratora:", error);
    res.status(500).json({
      success: false,
      message: "Nie udało się pobrać zamówień",
    });
  }
});

router.delete("/admin/:id", verifyToken, requireAdmin, async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Nieprawidłowe ID zamówienia",
      });
    }

    await client.query("BEGIN");

    const orderResult = await client.query(`
      SELECT id, payment_method, payment_status, refund_status, status
      FROM orders
      WHERE id = $1
      FOR UPDATE`, [id]
    );

    if (orderResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Nie znaleziono zamówienia",
      });
    }

    const order = orderResult.rows[0];

    if (order.payment_method !== "Płatność przy odbiorze") {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Można usuwać wyłącznie zamówienia z płatnością przy odbiorze",
      });
    }

    if ( order.payment_status !== "PENDING" || order.refund_status !== "NOT_REQUIRED") {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Nie można usunąć zamówienia z zakończoną lub rozpoczętą operacją finansową",
      });
    }

    if (order.status !== "CANCELED") {
      await client.query(`
        UPDATE orders
        SET status = 'CANCELED'
        WHERE id = $1`, [id]
      );
    }

    await client.query(`DELETE FROM orders WHERE id = $1`,[id]);
    await client.query("COMMIT");
    return res.status(200).json({
      success: true,
      message: `Zamówienie #${id} zostało usunięte`,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Błąd usuwania zamówienia:", error);
    return res.status(500).json({
      success: false,
      message: "Nie udało się usunąć zamówienia",
    });
  } finally { client.release() }
});

router.get("/myOrders/export", verifyToken, async (req, res) => {
  try {
    const userResult = await pool.query("SELECT email FROM users WHERE id = $1",[req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Użytkownik nie istnieje",
      });
    }

    const result = await pool.query(`
      SELECT
        o.id,
        o.created_at,
        o.status,
        o.payment_status,
        o.payment_method,
        o.delivery_method,
        o.subtotal,
        o.shipping_price,
        o.total,
        o.inpost_point_name,
        o.inpost_point_address,
        o.inpost_point_city,
        o.inpost_point_postal_code,
        COALESCE(
          json_agg(
            json_build_object(
              'product_name', oi.product_name,
              'quantity', oi.quantity,
              'price', oi.price
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE LOWER(o.email) = LOWER($1)
      GROUP BY o.id
      ORDER BY o.created_at DESC`,
      [userResult.rows[0].email]
    );

    res.status(200).json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Błąd pobierania historii zamówień do eksportu:", error);

    res.status(500).json({
      success: false,
      message: "Nie udało się pobrać historii zamówień",
    });
  }
});

module.exports = router;