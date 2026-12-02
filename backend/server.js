require("dotenv").config();
const cors = require("cors");
const express = require("express");
const path = require("path");
const app = express();
const p24 = require("./config/p24");

const productsRouter = require("./routes/products");
const categoriesRouter = require("./routes/categories");
const authRouter = require("./routes/auth");
const usersRouter = require("./routes/users");
const contactRouter = require("./routes/contact");
const eventsRouter = require("./routes/events");
const reservationsRouter = require("./routes/reservations");
const eventRegistrationsRouter = require("./routes/eventRegistrations");
const eventParticipantsRouter = require("./routes/eventParticipants");
const woocommerceWebhookRouter = require("./routes/webhooks/woocommerce");
const orderRouter = require("./routes/order");
const expireOrders = require("./jobs/expireOrders");
const battlePassRouter = require("./routes/battlepass");
const dashboardRouter = require("./routes/dashboard");
const p24WebhookRouter = require("./routes/webhooks/p24");
const checkPendingRefunds = require("./jobs/checkPendingRefunds");

app.use(cors());
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf } }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Pierwsze sprawdzenie bezpośrednio po uruchomieniu backendu.
checkPendingRefunds();
expireOrders();

// Kolejne sprawdzenia co minutę.
setInterval(expireOrders, 60 * 1000);
setInterval(checkPendingRefunds, 60 * 1000);

app.use("/products", productsRouter);
app.use("/categories", categoriesRouter);
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/contact", contactRouter);
app.use("/events", eventsRouter);
app.use("/reservations", reservationsRouter);
app.use("/eventRegistrations", eventRegistrationsRouter);
app.use("/eventParticipants", eventParticipantsRouter);
app.use("/webhooks/woocommerce", woocommerceWebhookRouter);
app.use("/order", orderRouter);
app.use("/battlepass", battlePassRouter);
app.use("/dashboard", dashboardRouter);
app.use("/webhooks/p24", p24WebhookRouter);

app.listen(3000, () => {
  console.log("Server działa na porcie 3000");
});

//TEMP
p24.testAccess()
  .then((response) => console.log("P24 TEST ACCESS:", response))
  .catch((error) => { console.error("P24 TEST ACCESS ERROR:", error.response?.data || error.message);
});
//