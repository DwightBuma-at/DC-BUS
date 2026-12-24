import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { buildSiteData, SITE_DATA_DIR } from "../scripts/exportSite.js";

it("keeps the hosted site's data in step with backend/data (run `npm run export-site`)", () => {
  for (const [name, data] of Object.entries(buildSiteData())) {
    const saved: unknown = JSON.parse(fs.readFileSync(path.join(SITE_DATA_DIR, name), "utf-8"));
    expect(saved, name).toEqual(JSON.parse(JSON.stringify(data)));
  }
});
