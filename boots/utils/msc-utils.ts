import moment from "moment"; // Importa a biblioteca moment
import { CategorizedValue } from "./msc-model";



export interface dataQuote {
  from: string;
  to: string;
  from_code: string;
  to_code: string;
  created_at: string;
  eta: string;
  etd: string;
  transit_time : string,
  values: CategorizedValue[];
}



export interface DatePair {
  eta: string;
  etd: string;
}
export const convertToInteger = (value) => {
  // Remove "USD" e espaços
  const cleanValue = value.replace(/USD/g, '').trim();
  
  // Remove quaisquer caracteres não numéricos exceto ponto decimal
  const numbersOnly = cleanValue.replace(/[^\d.]/g, '');
  
  // Multiplica por 1000 para converter para inteiro
  return Math.round(parseFloat(numbersOnly) * 1000);
};

const transformDates = (dates: string[]): DatePair[]  => {
  const formatDate = (dateStr: string): string => {
    return moment(dateStr, "DD MMM YYYY").format("YYYY-MM-DD");
  };
  const result: DatePair[] = [];
  for (let i = 0; i < dates.length; i += 2) {
    if (i + 1 < dates.length) {
      result.push({
        eta: formatDate(dates[i]),
        etd: formatDate(dates[i + 1]),
      });
    }
  }
  return result;
}

export const extractDates = (scheduleText: string): DatePair[] => {
  // Regex para encontrar datas no formato DD MMM YYYY onde YYYY é 2024
  const dateRegex =
    /(\d{2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s2024)/g;
  // Encontra todas as correspondências de datas
  const matches = scheduleText.match(dateRegex) || [];
  // Retorna array com as datas encontradas
  return transformDates(matches);
};

export const captureValuesUSDandBRLWithCategory = (
  text: string
): CategorizedValue[] => {
  const regex = /([a-zA-Z\s\[\]()-]+)(\d+[\d.,]*)\s*(USD|BRL)/g; // Expressão regular para capturar categorias e valores seguidos de "USD" ou "BRL"
  let matches: RegExpExecArray | null;
  const resultArray: CategorizedValue[] = [];

  const currentDateTime = moment().format(); // Gera a data e hora atual no formato ISO

  while ((matches = regex.exec(text)) !== null) {
    let category = matches[1].trim(); // Captura a categoria anterior ao valor
    category = category.replace(/Per Equipment/gi, "").trim(); // Remove "Per Equipment" da categoria

    const value = matches[2].trim(); // Captura o valor numérico
    const currency = matches[3].trim(); // Captura a moeda (USD ou BRL)

    resultArray.push({
      category,
      value,
      currency,
      created_at: currentDateTime, // Adiciona o timestamp da data/hora de criação
    });
  }

  return resultArray;
};
