import { defineConfig } from "@playwright/test";

export default defineConfig({
  use: {
    // proxy: {
    //   server: 'http://unblock.abcproxy.com:17610',
    //   // Se precisar de autenticação:
    //   username: 'DTLbe3XpF0-zone-unblock',
    //   password: '49581970',
    //   // Bypass para alguns endereços se necessário
    // },
    // Configurações base anti-bot
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    geolocation: { longitude: -43.9542, latitude: -19.8157 },
    permissions: ["geolocation"],

    // Configurações extras
    ignoreHTTPSErrors: false,
    javaScriptEnabled: true,

    extraHTTPHeaders: {
      "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
      "sec-ch-ua":
        '"Not_A Brand";v="99", "Google Chrome";v="109", "Chromium";v="109"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"Windows"',
    },
  },
});
