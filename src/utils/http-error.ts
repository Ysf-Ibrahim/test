export class HttpError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFound(message = "Resource not found") {
  return new HttpError(404, message);
}

export function forbidden(message = "Forbidden") {
  return new HttpError(403, message);
}

export function badRequest(message = "Bad request", details?: unknown) {
  return new HttpError(400, message, details);
}
