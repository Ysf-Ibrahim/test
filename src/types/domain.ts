export const userRoles = ["inventor", "founder", "innovation_center_admin"] as const;
export type UserRole = (typeof userRoles)[number];

export const endUserRoles = ["inventor", "founder"] as const;
export type EndUserRole = (typeof endUserRoles)[number];

export const requestStatuses = [
  "started",
  "answers_validated",
  "draft_generated",
  "submitted_to_office",
  "approved_by_office",
  "changes_requested",
  "archived"
] as const;
export type RequestStatus = (typeof requestStatuses)[number];

export type QuestionnaireFieldType = "text" | "textarea" | "select" | "boolean";

export interface QuestionnaireField {
  id: string;
  label: string;
  type: QuestionnaireFieldType;
  required: boolean;
  options?: string[];
}

export interface QuestionnaireSection {
  id: string;
  title: string;
  fields: QuestionnaireField[];
}

export interface Questionnaire {
  sections: QuestionnaireSection[];
}

export interface TemplateSection {
  heading: string;
  body: string;
}

export interface DocumentTemplate {
  title: string;
  introduction: string;
  sections: TemplateSection[];
}
