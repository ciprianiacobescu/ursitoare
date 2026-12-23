import type { E2eStackPart } from "./part.ts";

export const authorPart: E2eStackPart = {
  name: "author",
  async start() {
    return {
      env: { URSITOARE_AUTHOR_MODEL_ALIAS: "haiku-fast" },
      close: async () => undefined,
    };
  },
};
