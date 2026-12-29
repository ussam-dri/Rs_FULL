import { describe, expect, it } from "vitest";
import { normalizeMoroccanPhone } from "@/lib/phone";

describe("Moroccan phone numbers", () => {
  it("accepts local mobile format and converts to +212", () => {
    expect(normalizeMoroccanPhone("06 74 12 79 41")).toBe("+212674127941");
    expect(normalizeMoroccanPhone("0529876340")).toBe("+212529876340");
  });
  it("accepts international formats", () => {
    expect(normalizeMoroccanPhone("+212 6 12 34 56 78")).toBe("+212612345678");
    expect(normalizeMoroccanPhone("00212712345678")).toBe("+212712345678");
  });
  it("rejects numbers that are not Moroccan", () => {
    expect(normalizeMoroccanPhone("0812345678")).toBeNull();
    expect(normalizeMoroccanPhone("+33612345678")).toBeNull();
    expect(normalizeMoroccanPhone("06123")).toBeNull();
  });
});
