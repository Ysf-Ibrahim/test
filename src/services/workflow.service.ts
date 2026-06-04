import type { RequestStatus } from "../types/domain";
import { badRequest } from "../utils/http-error";

const allowedTransitions: Record<RequestStatus, RequestStatus[]> = {
  started: ["answers_validated", "draft_generated", "archived"],
  answers_validated: ["draft_generated", "changes_requested", "archived"],
  draft_generated: ["submitted_to_office", "changes_requested", "archived"],
  submitted_to_office: ["approved_by_office", "changes_requested", "archived"],
  approved_by_office: ["archived"],
  changes_requested: ["answers_validated", "draft_generated", "archived"],
  archived: []
};

export function assertStatusTransition(from: RequestStatus, to: RequestStatus) {
  if (from === to) {
    return;
  }

  if (!allowedTransitions[from]?.includes(to)) {
    throw badRequest(`Cannot transition request from ${from} to ${to}`);
  }
}

export function canAccessRequest(
  actor: { id: string; role: string },
  request: { userId: string }
) {
  return actor.role === "innovation_center_admin" || actor.id === request.userId;
}
