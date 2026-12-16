import fs from "node:fs";
fs.mkdirSync("public", { recursive: true });
const read = (f) => fs.readFileSync(f, "utf8");
let html = read("index.html")
  .replace(
    "/*css*/",
    [400, 500, 600, 700]
      .map(
        (w) =>
          "@font-face{font-family:Inter;font-weight:" +
          w +
          ";src:url(data:font/woff2;base64," +
          fs
            .readFileSync("assets/inter-latin-" + w + "-normal.woff2")
            .toString("base64") +
          ")}",
      )
      .join("") + read("style.css"),
  )
  .replace(
    "/*js*/",
    () =>
      read("assets/icons.js") +
      read("common.js") +
      read("app.js").replace(
        "<!--download-->",
        fs.existsSync("scripts/zip.py")
          ? '<a href="/CliniCore.zip" download>Download source code</a>'
          : "",
      ),
  );
fs.writeFileSync("public/index.html",html);
