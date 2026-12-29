import { describe, it, expect } from "vitest";
import { SUBJECTS } from "./data/subjects";
import { resolveSubjectProgress } from "./utils/storage";

describe("LabVerse Home module", () => {
  it("exposes exactly three real subject laboratories", () => {
    expect(SUBJECTS.map((s) => s.id)).toEqual(["ddco", "iot", "chemistry"]);
    expect(SUBJECTS.every((s) => s.experimentCount === 1)).toBe(true);
  });

  it("merges external progress props cleanly without inventing missing subjects", () => {
    const progress = resolveSubjectProgress({ ddco: 80, iot: 120 });
    expect(progress.ddco).toBe(80);
    expect(progress.iot).toBe(100);
    expect(progress.chemistry).toBeUndefined();
  });
});
