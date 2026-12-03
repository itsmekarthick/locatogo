import assert from "node:assert/strict";
import test from "node:test";
import { getCompanyDomain, getCompanyInitials, getCompanyLogoUrl } from "./company-brand.ts";

test("prefers the supplied website over a similar known brand", () => {
  assert.equal(getCompanyDomain("https://www.example.org/about", "Microsoft Partner"), "example.org");
  assert.equal(getCompanyDomain(null, "Microsoft India R&D"), "microsoft.com");
  assert.equal(getCompanyDomain(null, "Alphabetical Solutions"), "");
  assert.equal(getCompanyDomain(null, "Acme Google Consulting"), "");
  assert.equal(getCompanyDomain("https://localhost", "Unknown"), "");
  assert.equal(getCompanyDomain("https://münchen.de", "Unknown"), "xn--mnchen-3ya.de");
});

test("uses a shared domain URL and Unicode-safe initials", () => {
  assert.equal(getCompanyLogoUrl("example.org", "One"), getCompanyLogoUrl("example.org", "Two"));
  assert.match(getCompanyLogoUrl("example.org", "One"), /fallback=none/);
  assert.equal(getCompanyInitials("Nova Node"), "NN");
  assert.equal(getCompanyInitials("Acme Technologies"), "AC");
  assert.equal(getCompanyInitials("👩‍💻 Code"), "👩‍💻C");
  assert.equal(getCompanyInitials("Innobins | Best"), "IB");
  assert.equal(getCompanyInitials(""), "CO");
});
