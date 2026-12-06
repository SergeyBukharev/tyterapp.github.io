import { readBlogCatalog } from "./blog-files.mjs";

export function blogPlugin() {
  return {
    name: "tyter-markdown-blog",
    configureServer(server) {
      server.middlewares.use("/blog-index.json", (req, res, next) => {
        if (req.method !== "GET") return next();
        try {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(JSON.stringify(readBlogCatalog()));
        } catch (error) {
          next(error);
        }
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "blog-index.json",
        source: JSON.stringify(readBlogCatalog()),
      });
    },
  };
}
