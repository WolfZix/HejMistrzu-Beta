const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const verifyToken = require("../middleware/verifyToken");
const requireAdmin = require("../middleware/requireAdmin");
const bcrypt = require("bcrypt");

router.get("/", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { email } = req.query;
    let query = `
      SELECT
        id,
        username,
        email,
        name,
        surname,
        role,
        created_at
      FROM users
    `;

    const values = [];
    if (email) {
      query += ` WHERE email ILIKE $1`;
      values.push(`%${email}%`);
    }

    query += ` ORDER BY id ASC`;
    const result = await pool.query(query, values);

    const users = result.rows.map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      surname: user.surname,
      role: user.role,
      createdAt: user.created_at,
    }));

    res.json(users);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Nie udało się pobrać użytkowników",
    });
  }
});

router.get("/profile/stats", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM event_participants WHERE user_id = $1 AND attended = true) AS events,
        (SELECT COUNT(*) FROM orders WHERE user_id = $1) AS orders,
        (SELECT COUNT(*) FROM reservations WHERE user_id = $1) AS reservations,
        (SELECT COALESCE(SUM(points), 0) FROM battlepass_points WHERE user_id = $1) AS battlepass_points
    `, [userId]);
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Błąd przy pobieraniu statystyk profilu:", error);
    res.status(500).json({
      success: false,
      message: "Nie udało się pobrać statystyk profilu",
    });
  }
});

router.get("/:id/details", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Nieprawidłowe ID użytkownika",
      });
    }

    const result = await pool.query(
      `
        SELECT
          u.id,
          u.username,
          u.email,
          u.name,
          u.surname,
          u.role,
          u.created_at AS "createdAt",

          u.phone,
          u.country,
          u.city,
          u.postal_code AS "postalCode",
          u.address,
          u.company_name AS "companyName",
          u.nip,
          u.default_payment_method AS "defaultPaymentMethod",
          u.default_delivery_method AS "defaultDeliveryMethod",
          u.default_inpost_point AS "defaultInpostPoint",

          (
            SELECT COUNT(*)
            FROM orders o
            WHERE o.user_id = u.id
          ) AS "ordersCount",

          (
            SELECT COUNT(*)
            FROM orders o
            WHERE o.user_id = u.id
              AND o.payment_status = 'PAID'
              AND o.refund_status IS DISTINCT FROM 'COMPLETED'
          ) AS "paidOrdersCount",

          (
            SELECT COALESCE(
              SUM(
                o.total -
                CASE
                  WHEN o.refund_status = 'COMPLETED'
                  THEN COALESCE(o.refund_amount, 0)
                  ELSE 0
                END
              ), 0
            )
            FROM orders o
            WHERE o.user_id = u.id
              AND o.payment_status = 'PAID'
          ) AS "totalSpent",

          (
            SELECT COUNT(*)
            FROM orders o
            WHERE o.user_id = u.id
              AND o.refund_status = 'COMPLETED'
          ) AS "refundedOrdersCount",

          (
            SELECT COALESCE(SUM(o.refund_amount), 0)
            FROM orders o
            WHERE o.user_id = u.id
              AND o.refund_status = 'COMPLETED'
          ) AS "totalRefunded",

          (
            SELECT COUNT(*)
            FROM reservations r
            WHERE r.user_id = u.id
          ) AS "reservationsCount",

          (
            SELECT COUNT(*)
            FROM event_registrations er
            WHERE er.user_id = u.id
          ) AS "eventRegistrationsCount",

          (
            SELECT COUNT(*)
            FROM event_participants ep
            WHERE ep.user_id = u.id
          ) AS "eventParticipantsCount",

          (
            SELECT COUNT(*)
            FROM event_participants ep
            WHERE ep.user_id = u.id
              AND ep.attended = true
          ) AS "attendedEventsCount",

          (
            SELECT COALESCE(SUM(bp.points), 0)
            FROM battlepass_points bp
            WHERE bp.user_id = u.id
          ) AS "battlepassPoints",

          (
            SELECT COUNT(*)
            FROM battlepass_claims bc
            WHERE bc.user_id = u.id
          ) AS "battlepassClaimsCount",

          (
            SELECT COUNT(*)
            FROM battlepass_reward_claims brc
            WHERE brc.user_id = u.id
          ) AS "claimedRewardsCount",

          (
            SELECT COUNT(*)
            FROM battlepass_rewards br
            WHERE br.is_active = true
          ) AS "activeRewardsCount",

          (
            SELECT COALESCE(
              json_agg(history ORDER BY history.created_at DESC),
              '[]'::json
            )
            FROM (
              SELECT
                bp.points,
                bp.source_type AS "sourceType",
                bp.description,
                bp.created_at
              FROM battlepass_points bp
              WHERE bp.user_id = u.id
              ORDER BY bp.created_at DESC
              LIMIT 5
            ) history
          ) AS "recentBattlepassHistory",

          (
            SELECT COALESCE(
              json_agg(order_data ORDER BY order_data.created_at DESC),
              '[]'::json
            )
            FROM (
              SELECT
                o.id,
                o.total,
                o.status,
                o.payment_status AS "paymentStatus",
                o.refund_status AS "refundStatus",
                o.created_at
              FROM orders o
              WHERE o.user_id = u.id
              ORDER BY o.created_at DESC
              LIMIT 5
            ) order_data
          ) AS "recentOrders"

        FROM users u
        WHERE u.id = $1
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Nie znaleziono użytkownika",
      });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error("Błąd pobierania szczegółów użytkownika:", error);

    return res.status(500).json({
      success: false,
      message: "Nie udało się pobrać szczegółów użytkownika",
    });
  }
});

router.post("/", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { name, surname, username, email, password, role = "user" } =
      req.body;

    if (
      !name?.trim() ||
      !surname?.trim() ||
      !username?.trim() ||
      !email?.trim() ||
      !password?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Wszystkie pola są wymagane",
      });
    }

    if (!["user", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Nieprawidłowa rola użytkownika",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Użytkownik z takim adresem email już istnieje",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, surname, username, email, password_hash, role)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, username, email, name, surname, role, created_at`,
      [
        name.trim(),
        surname.trim(),
        normalizedUsername,
        normalizedEmail,
        hashedPassword,
        role,
      ]
    );

    return res.status(201).json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Błąd tworzenia użytkownika:", error);

    return res.status(500).json({
      success: false,
      message: "Nie udało się utworzyć użytkownika",
    });
  }
});

router.patch("/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, surname, username, email, password, role } = req.body;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Nieprawidłowe ID użytkownika",
      });
    }

    if (id === "1") {
      return res.status(403).json({
        success: false,
        message: "Nie można edytować tego użytkownika",
      });
    }

    const allowedFields = [
      "name",
      "surname",
      "username",
      "email",
      "password",
      "role",
    ];

    const providedFields = allowedFields.filter((field) =>
      Object.prototype.hasOwnProperty.call(req.body, field)
    );

    if (providedFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nie podano żadnych pól do aktualizacji",
      });
    }

    const existingUser = await pool.query("SELECT id FROM users WHERE id = $1",[id]);
    if (existingUser.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Nie znaleziono użytkownika",
      });
    }

    const updates = [];
    const values = [];
    const addUpdate = (column, value) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (providedFields.includes("name")) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Imię nie może być puste",
        });
      }
      addUpdate("name", name.trim());
    }

    if (providedFields.includes("surname")) {
      if (typeof surname !== "string" || !surname.trim()) {
        return res.status(400).json({
          success: false,
          message: "Nazwisko nie może być puste",
        });
      }
      addUpdate("surname", surname.trim());
    }

    if (providedFields.includes("username")) {
      if (typeof username !== "string" || !username.trim()) {
        return res.status(400).json({
          success: false,
          message: "Nazwa użytkownika nie może być pusta",
        });
      }
      addUpdate("username", username.trim());
    }

    if (providedFields.includes("email")) {
      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: "Email nie może być pusty",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const emailCheck = await pool.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2`,
        [normalizedEmail, id]
      );

      if (emailCheck.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Użytkownik z takim adresem email już istnieje",
        });
      }
      addUpdate("email", normalizedEmail);
    }

    if (providedFields.includes("role")) {
      if (!["user", "admin"].includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Nieprawidłowa rola użytkownika",
        });
      }
      addUpdate("role", role);
    }

    if (providedFields.includes("password")) {
      if (typeof password !== "string" || !password.trim()) {
        return res.status(400).json({
          success: false,
          message: "Hasło nie może być puste",
        });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      addUpdate("password_hash", hashedPassword);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nie podano poprawnych danych do aktualizacji",
      });
    }

    values.push(id);

    const query = `
      UPDATE users
      SET ${updates.join(", ")}
      WHERE id = $${values.length}
      RETURNING id, username, email, name, surname, role, created_at
    `;

    const result = await pool.query(query, values);
    return res.json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Błąd edycji użytkownika:", error);
    return res.status(500).json({
      success: false,
      message: "Nie udało się zaktualizować użytkownika",
    });
  }
});

router.delete("/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Nieprawidłowe ID użytkownika",
      });
    }

    if (id === "1") {
      return res.status(403).json({
        success: false,
        message: "Nie można usunąć tego użytkownika",
      });
    }

    const result = await pool.query(
      `DELETE FROM users WHERE id = $1 RETURNING id, username, email`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Nie znaleziono użytkownika",
      });
    }

    return res.json({
      success: true,
      message: "Użytkownik został usunięty",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Błąd usuwania użytkownika:", error);

    return res.status(500).json({
      success: false,
      message: "Nie udało się usunąć użytkownika",
    });
  }
});

module.exports = router;