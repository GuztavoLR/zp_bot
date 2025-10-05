import { test, expect, Locator } from "@playwright/test";
import * as fs from "fs"; // Importa o módulo fs para manipular arquivos
import {
  captureValuesUSDandBRLWithCategory,
  convertToInteger,
  extractDates,
} from "./utils/msc-utils";
import moment from "moment"; // Importa a biblioteca moment
import mongoose from "mongoose";
import { CategorizedValue, NewBootModel } from "./utils/msc-model";
import quotesFirebaseDataService from "./firebase/service/quotes.firebase.data.service";
import { NewBootRepository } from "./utils/Repository/NewBootRepository";

test("BOOT MSC", async ({ page }) => {
  interface ValueItem {
    category: string;
    value: string;
    currency: string;
  }

  interface FreightValues {
    base_freight: number;
    isps: number;
    bunker: number;
  }

  const clickDirectWithTimeout = async (
    timeoutMs: number = 7000
  ): Promise<void> => {
    try {
      const clickPromise = page.getByText("Direct").click();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Direct click timeout")), timeoutMs);
      });

      await Promise.race([clickPromise, timeoutPromise]);
    } catch (error) {
      console.log("Could not find Direct option, continuing with TBA");
    }
  };

  function extractFreightValues(values: ValueItem[]): FreightValues {
    const result: FreightValues = {
      base_freight: 0,
      isps: 0,
      bunker: 0,
    };

    let shouldSumBaseFreight = true;

    values.forEach((item) => {
      const numericValue = parseFloat(item.value.replace(/[,.]/g, ""));

      if (item.category.includes("THC")) {
        shouldSumBaseFreight = false;
      }

      if (item.category.includes("CSF")) {
        result.isps = numericValue;
      } else if (item.category.includes("BRC")) {
        result.bunker = numericValue;
      } else if (
        shouldSumBaseFreight &&
        item.currency === "USD" &&
        item.category &&
        item.category.trim() !== ""
      ) {
        result.base_freight += numericValue;
      }
    });

    return result;
  }
  const clickWithTimeout = async (
    locator: Locator,
    timeoutMs: number = 7000
  ): Promise<void> => {
    try {
      const clickPromise = locator.click();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error("Click operation timeout")),
          timeoutMs
        );
      });

      await Promise.race([clickPromise, timeoutPromise]);
    } catch (error) {
      console.error("Click operation failed or timed out");
      throw new Error("Click operation timed out");
    }
  };

  const getTransitTimeWithTimeout = async () => {
    try {
      const transitTimePromise = page
        .locator('[data-test-id="EstTT_1"]')
        .getByText("Days")
        .textContent();

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Transit time fetch timeout")), 1000);
      });

      const transitTime = await Promise.race([
        transitTimePromise,
        timeoutPromise,
      ]);
      return transitTime || "TBA";
    } catch (error) {
      console.log(
        "Could not fetch transit time within timeout, defaulting to TBA"
      );
      return "TBA";
    }
  };

  if (
    !process.env.ORIGIN ||
    !process.env.DESTINATION ||
    !process.env.USER ||
    !process.env.PASSWORD ||
    !process.env.USERID
  ) {
    test.fail(true, "E necessario passar todos os parametros corretamente");
  }
  const origin = process.env.ORIGIN ? process.env.ORIGIN.trim() : "";
  const destination = process.env.DESTINATION
    ? process.env.DESTINATION.trim()
    : "";
  const user = process.env.USER ? process.env.USER.trim() : "";
  const password = process.env.PASSWORD ? process.env.PASSWORD.trim() : "";
  const userId = process.env.USERID ? process.env.USERID.trim() : "";
  const dateEnv = process.env.DATE ? process.env.DATE.trim() : "";

  const db =
    "mongodb+srv://karavel_app:yHvCP5f82Lz7nnoW@cluster0.oem86y1.mongodb.net/karavel?retryWrites=true&w=majority";

  console.log("Iniciado bot MSC ");
  console.log("Configurações: ", {
    origin: origin,
    destination,
    user,
    password,
    db,
  });

  //BOOT
  test.setTimeout(120000000);
  try {
    await page.goto(
      "https://www.mymsc.com/myMSC/?errorMessage=You%20have%20been%20timed%20out%20of%20the%20system.&returnUrl=%2FmyMSC%2Finstantquote"
    );
    // await page
    //   .getByRole("button", { name: "Aceitar todos os cookies" })
    //   .click();
    await page.getByRole("button", { name: "Aceitar Tudo" }).click();
    await page.locator("#UserName").click();
    await page.locator("#UserName").fill(user);
    await page.getByRole("link", { name: "Next" }).click();
    await page.getByPlaceholder("Password").click();
    await page.getByPlaceholder("Password").press("CapsLock");
    await page.getByPlaceholder("Password").fill("CF");
    await page.getByPlaceholder("Password").press("CapsLock");
    await page.getByPlaceholder("Password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();
    await page.waitForTimeout(5000);
    await page.getByLabel("Select Start Point").click();
    await page.getByLabel("Select Start Point").fill(origin);
    await page.waitForTimeout(1000);
    await clickWithTimeout(page.locator("#origin-option-0"));
    await page.getByLabel("Select End Point").click();
    await page.getByLabel("Select End Point").fill(destination);
    await page.waitForTimeout(2000);
    await clickWithTimeout(page.locator("#destination-option-0"));
    await page.waitForTimeout(1000);
    await page.locator('[data-test-id="search-rate-button"]').click();
    await page.waitForTimeout(4000);
    const fromText = await page
      .locator('[data-test-id="search-info-from-value"]')
      .textContent();
    const toText = await page
      .locator('[data-test-id="search-info-to-value"]')
      .textContent();
    console.log(
      `Extraindo valores de frete dos destinos ${fromText} - ${toText}`
    );
    let transitTime = await getTransitTimeWithTimeout();
    if (transitTime == "TBA") {
      try {
        await clickDirectWithTimeout();
        transitTime = await getTransitTimeWithTimeout();
      } catch (error) {
        console.log("Could not find Direct option, continuing with TBA");
      }
    }
    await page.locator('[data-test-id="showDetailsIcon-1"]').click();
    let valueTotal40 = await page
      .locator('[data-test-id="chargesTotal_0"]')
      .textContent();
    let panelValues40 = await page.locator("#simple-tabpanel-0").textContent();
    await page.waitForTimeout(500);
    await page.locator('[data-test-id="tabScheduleResult"]').click();
    let panelSchedules40 = await page
      .locator('[data-test-id="tabPanelScheduleResult"] div')
      .filter({ hasText: "Schedule displayed below are" })
      .nth(1)
      .textContent();
    await page.getByRole("button", { name: "" }).click();
    await page.locator('[data-test-id="showDetailsIcon-0"]').click();
    await page.waitForTimeout(500);
    let valueTotal20 = await page
      .locator('[data-test-id="chargesTotal_0"]')
      .textContent();
    let panelValues20 = await page.locator("#simple-tabpanel-0").textContent();
    await page.waitForTimeout(500);
    await page.locator('[data-test-id="tabScheduleResult"]').click();
    let panelSchedules20 = await page
      .locator('[data-test-id="tabPanelScheduleResult"] div')
      .filter({ hasText: "Schedule displayed below are" })
      .nth(1)
      .textContent();

    // let datesSchedules = extractDates(panelSchedules ? panelSchedules.trim() : "");
    await page.waitForTimeout(500);

    const schedules40 = panelSchedules40 ? panelSchedules40 : "";
    const schedules20 = panelSchedules20 ? panelSchedules20 : "";

    const ArrayDatas40 = extractDates(schedules40);
    const ArrayDatas20 = extractDates(schedules20);
    const categorizedValuesArray40: CategorizedValue[] =
      captureValuesUSDandBRLWithCategory(panelValues40 ? panelValues40 : ""); // Captura os valores categorizados em USD e BRL
    const categorizedValuesArray20: CategorizedValue[] =
      captureValuesUSDandBRLWithCategory(panelValues20 ? panelValues20 : ""); // Captura os valores categorizados em USD e BRL

    await mongoose.connect(db);

    console.log("Conectado ao MongoDB com sucesso.");

    // Inserir os dados no MongoDB

    if (ArrayDatas40.length === 0 && dateEnv) {
      ArrayDatas40.push({
        eta: dateEnv,
        etd: dateEnv,
      });
    }

    if (ArrayDatas20.length === 0 && dateEnv) {
      ArrayDatas20.push({
        eta: dateEnv,
        etd: dateEnv,
      });
    }

    for (let i = 0; i < ArrayDatas40.length; i++) {
      try {
        const data = ArrayDatas40[i];

        const otherValues = extractFreightValues(categorizedValuesArray40);

        const formatMongo = {
          from: fromText || "",
          to: toText || "",
          type: "msc",
          from_code: origin,
          to_code: destination,
          values: categorizedValuesArray40,
          created_at: moment().format(),
          value: convertToInteger(valueTotal40),
          user_email_boot: user,
          waiting_bot: false,
          isps: otherValues.isps,
          bunker: otherValues.bunker,
          base_freight: otherValues.base_freight.toString(),
          eta: moment(data.etd).toDate(),
          etd: moment(data.eta).toDate(),
          transit_time: transitTime,
          user_id: userId,
          container_size: "40",
        };

        const formatFireBase = {
          from: fromText || "",
          to: toText || "",
          type: "msc",
          from_code: origin,
          to_code: destination,
          waiting_bot: false,
          values: categorizedValuesArray40,
          isps: otherValues.isps,
          bunker: otherValues.bunker,
          base_freight: otherValues.base_freight.toString(),
          created_at: moment().format(),
          value: convertToInteger(valueTotal40),
          user_email_boot: user,
          eta: moment(data.etd).format("YYYY-MM-DD"),
          etd: moment(data.eta).format("YYYY-MM-DD"),
          transit_time: transitTime,
          user_id: userId,
          container_size: "40",
        };

        // Execute as operações assíncronas sequencialmente

        const exist = await NewBootRepository.findOne({
          from_code: origin,
          to_code: destination,
          date: moment(data.eta).utc().startOf("day").format("YYYY-MM-DD"),
          type: "msc",
          container_size: "40",
          user_id: userId,
        });

        if (!exist) {
          const etdTempUSFirebase = moment(dateEnv)
            .utc()
            .startOf("day")
            .format("YYYY-MM");
          await new quotesFirebaseDataService(etdTempUSFirebase).create(
            formatFireBase
          );
        }
        await NewBootModel.insertMany(formatMongo);
      } catch (error) {
        console.error(`Error processing item ${i}:`, error);
        // Você pode decidir se quer continuar o loop ou throw error aqui
      }
    }

    for (let i = 0; i < ArrayDatas20.length; i++) {
      try {
        const data = ArrayDatas20[i];

        const otherValues = extractFreightValues(categorizedValuesArray20);

        const formatMongo = {
          from: fromText || "",
          to: toText || "",
          type: "msc",
          from_code: origin,
          to_code: destination,
          values: categorizedValuesArray20,
          isps: otherValues.isps,
          bunker: otherValues.bunker,
          base_freight: otherValues.base_freight.toString(),
          created_at: moment().format(),
          value: convertToInteger(valueTotal20),
          user_email_boot: user,
          waiting_bot: false,
          eta: moment(data.etd).toDate(),
          etd: moment(data.eta).toDate(),
          transit_time: transitTime,
          user_id: userId,
          container_size: "20",
        };

        const formatFireBase = {
          from: fromText || "",
          to: toText || "",
          type: "msc",
          from_code: origin,
          to_code: destination,
          waiting_bot: false,
          values: categorizedValuesArray20,
          isps: otherValues.isps,
          bunker: otherValues.bunker,
          base_freight: otherValues.base_freight.toString(),
          created_at: moment().format(),
          value: convertToInteger(valueTotal20),
          user_email_boot: user,
          eta: moment(data.etd).format("YYYY-MM-DD"),
          etd: moment(data.eta).format("YYYY-MM-DD"),
          transit_time: transitTime,
          user_id: userId,
          container_size: "20",
        };

        // Execute as operações assíncronas sequencialmente

        const exist = await NewBootRepository.findOne({
          from_code: origin,
          to_code: destination,
          date: moment(data.eta).utc().startOf("day").format("YYYY-MM-DD"),
          container_size: "20",
          type: "msc",
        });

        if (!exist) {
          const etdTempUSFirebase = moment(dateEnv)
            .utc()
            .startOf("day")
            .format("YYYY-MM");
          await new quotesFirebaseDataService(etdTempUSFirebase).create(
            formatFireBase
          );
          await NewBootModel.insertMany(formatMongo);
        }
      } catch (error) {
        console.error(`Error processing item ${i}:`, error);
        // Você pode decidir se quer continuar o loop ou throw error aqui
      }
    }
  } catch (error) {
    await page.close();
    test.fail(true, "Click operation timed out");
  }

  console.log("Dados de frete inseridos  com sucesso no MongoDB.");
  mongoose.disconnect(); // Fecha a conexão após a inserção
});
