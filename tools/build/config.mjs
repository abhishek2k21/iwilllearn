// Extracted mechanically from build.mjs — no behaviour change.
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CONTENT = path.join(ROOT, "content");
export const SRC = path.join(ROOT, "src");
export const SITE_URL = "https://abhishek2k21.github.io/iwilllearn/";
// Set either token/ID to enable free privacy-friendly analytics on rebuild.
export const ANALYTICS_CONFIG = {
  cfBeaconToken: process.env.LEARN_CF_BEACON || "",
  gaMeasurementId: process.env.LEARN_GA_ID || "",
};
export const COMMUNITY_URL = "https://github.com/abhishek2k21/iwilllearn/discussions";
export const DRAFT = process.argv.includes("--draft");
export const SKIP_JAVA = process.argv.includes("--no-java");

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const JAVA_KEYWORDS = new Set(
  `abstract assert boolean break byte case catch char class const continue
   default do double else enum extends final finally float for if implements
   import instanceof int interface long native new package private protected
   public return short static strictfp super switch synchronized this throw
   throws transient try var void volatile while yield record sealed permits
   when`.split(/\s+/),
);

