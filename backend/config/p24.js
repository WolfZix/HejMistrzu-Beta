const axios = require("axios");

const requiredEnv = [
  "P24_BASE_URL",
  "P24_POS_ID",
  "P24_API_KEY",
];

for (const variable of requiredEnv) {
  if (!process.env[variable]?.trim()) {
    throw new Error(`Brak wymaganej zmiennej środowiskowej: ${variable}`);
  }
}

const baseURL = process.env.P24_BASE_URL.trim();

const allowedUrls = ["https://sandbox.przelewy24.pl/api/v1", "https://secure.przelewy24.pl/api/v1"];

if (!allowedUrls.includes(baseURL)) throw new Error("Nieprawidłowy P24_BASE_URL");

const p24 = axios.create({
  baseURL,
  auth: {
    username: process.env.P24_POS_ID.trim(),
    password: process.env.P24_API_KEY.trim(),
  },
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

module.exports = p24;
