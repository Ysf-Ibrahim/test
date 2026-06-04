import {
  deriveAssumptionsAndWarnings,
  validateAnswers
} from "../../src/services/questionnaire.service";
import type { Questionnaire } from "../../src/types/domain";

const questionnaire: Questionnaire = {
  sections: [
    {
      id: "project",
      title: "Project",
      fields: [
        { id: "projectTitle", label: "Project title", type: "text", required: true },
        { id: "usesUniversityResources", label: "Uses resources", type: "boolean", required: true },
        {
          id: "targetJurisdiction",
          label: "Jurisdiction",
          type: "select",
          required: true,
          options: ["UAE", "US", "other"]
        }
      ]
    }
  ]
};

describe("validateAnswers", () => {
  it("returns missing and invalid fields", () => {
    const result = validateAnswers(questionnaire, {
      usesUniversityResources: "yes",
      targetJurisdiction: "UK"
    });

    expect(result).toEqual({
      isValid: false,
      missingFields: ["projectTitle"],
      invalidFields: ["usesUniversityResources", "targetJurisdiction"]
    });
  });

  it("accepts complete answers", () => {
    const result = validateAnswers(questionnaire, {
      projectTitle: "Solar desalination controller",
      usesUniversityResources: true,
      targetJurisdiction: "UAE"
    });

    expect(result.isValid).toBe(true);
    expect(result.missingFields).toEqual([]);
    expect(result.invalidFields).toEqual([]);
  });
});

describe("deriveAssumptionsAndWarnings", () => {
  it("adds phase 1 warnings for resource use, confidentiality, and non-UAE jurisdiction", () => {
    const result = deriveAssumptionsAndWarnings({
      role: "inventor",
      jurisdiction: "US",
      answers: {
        usesUniversityResources: true,
        externalFunding: false,
        confidentialInformation: true,
        targetJurisdiction: "US"
      }
    });

    expect(result.assumptions).toContain(
      "The request is treated as an invention or innovation disclosure workflow."
    );
    expect(result.warnings).toContain("University resource use requires Innovation Center office review.");
    expect(result.warnings).toContain(
      "Confidential or unpublished information should be handled under AUIC confidentiality controls."
    );
    expect(result.warnings).toContain(
      "Non-UAE jurisdiction selection requires jurisdiction-specific review before institutional use."
    );
  });
});
