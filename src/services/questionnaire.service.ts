import type { Questionnaire, QuestionnaireField } from "../types/domain";

export interface ValidationResult {
  isValid: boolean;
  missingFields: string[];
  invalidFields: string[];
}

function isEmpty(value: unknown) {
  return value === undefined || value === null || value === "";
}

function isValidFieldValue(field: QuestionnaireField, value: unknown) {
  if (isEmpty(value)) {
    return !field.required;
  }

  if (field.type === "boolean") {
    return typeof value === "boolean";
  }

  if (field.type === "select") {
    return typeof value === "string" && Boolean(field.options?.includes(value));
  }

  return typeof value === "string" && value.trim().length > 0;
}

export function validateAnswers(
  questionnaire: Questionnaire,
  answers: Record<string, unknown>
): ValidationResult {
  const missingFields: string[] = [];
  const invalidFields: string[] = [];

  for (const section of questionnaire.sections) {
    for (const field of section.fields) {
      const value = answers[field.id];

      if (field.required && isEmpty(value)) {
        missingFields.push(field.id);
        continue;
      }

      if (!isValidFieldValue(field, value)) {
        invalidFields.push(field.id);
      }
    }
  }

  return {
    isValid: missingFields.length === 0 && invalidFields.length === 0,
    missingFields,
    invalidFields
  };
}

export function deriveAssumptionsAndWarnings(input: {
  role: string;
  jurisdiction: string;
  answers: Record<string, unknown>;
}) {
  const assumptions = [
    "Generated drafts are for AUIC office review and are not legal advice.",
    "The user has confirmed university affiliation and eligibility information."
  ];
  const warnings = [
    "This document is not signed and does not create institutional authorization."
  ];

  if (input.role === "inventor") {
    assumptions.push("The request is treated as an invention or innovation disclosure workflow.");
  }

  if (input.role === "founder") {
    assumptions.push("The request is treated as a startup or commercialization workflow.");
  }

  if (input.answers.usesUniversityResources === true) {
    warnings.push("University resource use requires Innovation Center office review.");
  }

  if (input.answers.externalFunding === true) {
    warnings.push("External funding or sponsor involvement may affect ownership or approval assumptions.");
  }

  if (input.answers.confidentialInformation === true) {
    warnings.push("Confidential or unpublished information should be handled under AUIC confidentiality controls.");
  }

  const targetJurisdiction = String(input.answers.targetJurisdiction ?? input.jurisdiction);
  if (targetJurisdiction !== "UAE") {
    warnings.push("Non-UAE jurisdiction selection requires jurisdiction-specific review before institutional use.");
  }

  return { assumptions, warnings };
}
