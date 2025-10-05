import { BrowserContext, Page } from '@playwright/test';

// Função para adicionar delays aleatórios
async function addRandomDelay() {
  const delay = Math.floor(Math.random() * (2000 - 500 + 1) + 500);
  await new Promise(resolve => setTimeout(resolve, delay));
}

// Função para interceptar e modificar o codegen
export async function setupContext(context: BrowserContext) {
  // Intercepta as ações de clique
  context.on('page', async (page: Page) => {
    const originalClick = page.click;
    page.click = async (selector: string, options?: any) => {
      await addRandomDelay();
      return originalClick.call(page, selector, options);
    };

    // Intercepta digitação
    const originalType = page.type;
    page.type = async (selector: string, text: string, options?: any) => {
      await addRandomDelay();
      return originalType.call(page, selector, text, { ...options, delay: 100 });
    };
  });
}