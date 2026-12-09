import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default {
  root: path.resolve(__dirname, "../../frontend"),
  server: {
    fs: {
      allow: [path.resolve(__dirname, "../..")],
    },
  },
  test: {
    include: [
      path.resolve(__dirname, "html_sanitizer/**/*.test.ts").replace(/\\/g, "/"),
      path.resolve(__dirname, "public_catalog/**/*.test.ts").replace(/\\/g, "/"),
    ],
    server: {
      deps: {
        external: [/jsdom/],
      },
    },
  },
};
