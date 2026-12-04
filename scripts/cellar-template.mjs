// Builds docs/cellar/Cellar Import Template.xlsx from the Flavor Wheel in data/bottles.json.
// Run: node scripts/cellar-template.mjs
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";

const root = path.resolve(import.meta.dirname, "..");
const { wheel } = JSON.parse(fs.readFileSync(path.join(root, "data/bottles.json"), "utf8"));
const out = path.join(root, "docs/cellar/Cellar Import Template.xlsx");

const RESEARCH = [
  "Age", "ABV", "Region", "Profile", "Primary Cask", "Secondary Cask",
  "Wheel Families", "Wheel Subgroups", "Wheel Descriptors", "Notes", "Tasting Notes",
];
const BOTTLES = ["Distillery / Producer", "Bottling", "Status", "Place", "Location", ...RESEARCH];
const GRAVEYARD = ["Distillery / Producer", "Bottling", "Date Finished", ...RESEARCH];

// Twelve are the Society's own flavour profiles; the last four are this cellar's additions.
const PROFILES = [
  ["Young & Spritely", "Young, fresh and lively: grassy, zesty, light fruit, little oak, no smoke."],
  ["Sweet, Fruity & Mellow", "Soft and easy: fresh orchard fruit, vanilla and honey over gentle oak, no smoke."],
  ["Spicy & Sweet", "Sweet oak spice (cinnamon, ginger, clove) over vanilla, honey and fruit, no smoke."],
  ["Spicy & Dry", "Dry, peppery or woody spice leads, often with nuts or tannin; little sweetness, no smoke."],
  ["Deep, Rich & Dried Fruits", "Dark and heavy: raisin, fig, date and chocolate, often from sherry casks, no smoke."],
  ["Old & Dignified", "Long-aged and complex: old wood, polish, leather, wax or tropical fruit; smoke faint if any."],
  ["Light & Delicate", "Light body: floral, cereal, grassy or citrus notes, no smoke."],
  ["Juicy, Oak & Vanilla", "Vanilla, coconut and toasted oak lead, with juicy fruit, no smoke."],
  ["Oily & Coastal", "Oily or waxy body with sea salt, brine and maritime notes; smoke light or absent."],
  ["Lightly Peated", "A gentle wisp of smoke beneath fruit, cereal or oak."],
  ["Peated", "Smoke is a main character, with medicinal, maritime or earthy notes."],
  ["Heavily Peated", "Smoke dominates: heavy medicinal, tar, ash or bonfire notes."],
  ["Smoky & Fruity", "Clear smoke and clear fruit in balance; neither hides the other."],
  ["Sweet & Zesty", "Bright citrus and sweet fruit lead, with vanilla; lively rather than rich, no smoke."],
  ["Ripe Fruits & Honey", "Ripe orchard or tropical fruit with honey and vanilla; fuller than Sweet, Fruity & Mellow."],
  ["Dried Fruits & Spices", "Dried fruit with oak spice; lighter and drier than Deep, Rich & Dried Fruits."],
];

const HOW_TO = [
  ["How to fill in this template"],
  [],
  ["One row is one physical bottle. Two bottles of the same whisky are two rows."],
  ["Open bottles go on Open Bottles, sealed bottles on Closed Bottles, finished bottles on Graveyard."],
  ["Status is Open, Closed or Killed. It is what counts if it disagrees with the tab."],
  ["You must fill in: Distillery / Producer, Bottling and Status. On Graveyard: Distillery / Producer and Bottling."],
  ["Place is the building the bottle is in, in your own words. Leave it blank if you only have one."],
  ["Location is where the bottle sits inside that Place, such as \"Bar cabinet, shelf 2\"."],
  ["Age is a whole number or NAS. ABV is a number with no % sign, such as 46 or 57.1."],
  ["Put several values in one cell with | between them, such as Ex-bourbon | Oloroso sherry."],
  ["Put anything else you know (batch, cask number, a story, where you bought it) in Notes or the cask columns."],
  ["Do not add columns or rename them. Do not edit the Wheel Glossary or Profiles tabs."],
  ["Then give this workbook and the Cellar Research Guide to Claude, about 15 bottles at a time."],
];

function sheet(rows, widths) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = widths.map((wch) => ({ wch }));
  return ws;
}

const widthsFor = (headers) =>
  headers.map((h) => (h === "Notes" || h === "Tasting Notes" ? 60 : h.startsWith("Wheel") ? 30 : 18));

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, sheet(HOW_TO, [110]), "How to fill");
XLSX.utils.book_append_sheet(wb, sheet([BOTTLES], widthsFor(BOTTLES)), "Open Bottles");
XLSX.utils.book_append_sheet(wb, sheet([BOTTLES], widthsFor(BOTTLES)), "Closed Bottles");
XLSX.utils.book_append_sheet(wb, sheet([GRAVEYARD], widthsFor(GRAVEYARD)), "Graveyard");

// Same layout the importer reads: one row per Subgroup, Descriptors joined with |.
const glossary = [["Family", "Color", "Wheel Subgroups", "Descriptors"]];
for (const family of wheel) {
  for (const sub of family.subgroups) {
    glossary.push([family.name, family.color, sub.name, sub.descriptors.join(" | ")]);
  }
}
XLSX.utils.book_append_sheet(wb, sheet(glossary, [12, 10, 18, 110]), "Wheel Glossary");
XLSX.utils.book_append_sheet(wb, sheet([["Profile", "Meaning"], ...PROFILES], [26, 100]), "Profiles");

fs.mkdirSync(path.dirname(out), { recursive: true });
XLSX.writeFile(wb, out);
console.log(`Wrote ${path.relative(root, out)}: ${glossary.length - 1} Subgroups, ${PROFILES.length} Profiles`);
