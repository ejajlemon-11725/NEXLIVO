import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.flatten().fieldErrors,
    });
    return;
  }

  console.error("[API Error]:", err);
  const status = (err as { status?: number })?.status || 500;
  const message = (err as { message?: string })?.message || "Internal server error";
  res.status(status).json({ error: message });
}