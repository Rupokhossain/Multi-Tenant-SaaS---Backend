import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import multer from "multer";
import { Prisma } from "../../generated/prisma/client";
import config from "../config";
import { AppError } from "../utils/AppError";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const globalErrorHandler = async (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (config.node_env === "development") {
    console.log("Error from Global Error Handler", err);
  }

  let statusCode: number = httpStatus.INTERNAL_SERVER_ERROR;
  let errorMessage = "Internal Server Error";
  let errorName = "Internal Server Error";
  let isOperational = false;

  if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = httpStatus.BAD_REQUEST;
    errorMessage = "You have provided incorrect field type or missing fields";
    errorName = "ValidationError";
    isOperational = true;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    isOperational = true;
    errorName = "DatabaseError";
    if (err.code === "P2002") {
      statusCode = httpStatus.CONFLICT;
      errorMessage = "Duplicate record already exists";
    } else if (err.code === "P2003") {
      statusCode = httpStatus.BAD_REQUEST;
      errorMessage = "Invalid reference: foreign key constraint failed";
    } else if (err.code === "P2025") {
      statusCode = httpStatus.NOT_FOUND;
      errorMessage = "Requested record was not found";
    } else {
      statusCode = httpStatus.BAD_REQUEST;
      errorMessage = "Database request failed";
    }
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    if (err.errorCode === "P1000") {
      statusCode = httpStatus.UNAUTHORIZED;
      errorMessage =
        "Authentication failed against database server. Please check your credentials.";
    } else if (err.errorCode === "P1001") {
      statusCode = httpStatus.SERVICE_UNAVAILABLE;
      errorMessage = "Cannot reach database server";
    }
  } else if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    statusCode = httpStatus.INTERNAL_SERVER_ERROR;
    errorMessage = "Error occurred during query execution";
  } else if (err instanceof multer.MulterError) {
    isOperational = true;
    statusCode = httpStatus.BAD_REQUEST;
    errorName = "UploadError";
    errorMessage =
      err.code === "LIMIT_FILE_SIZE"
        ? "File size cannot exceed 5 MB."
        : err.message;
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorMessage = err.message;
    errorName = err.name || "AppError";
    isOperational = true;
  } else if (err instanceof Error) {
    errorMessage = err.message;
    errorName = err.name;
  }

  const isDev = config.node_env === "development";

  res.status(statusCode).json({
    success: false,
    statusCode,
    name: isDev || isOperational ? errorName : "Internal Server Error",
    message: isDev || isOperational ? errorMessage : "Internal Server Error",
    error: isDev ? err : undefined,
    stack: isDev ? err.stack : undefined,
  });
};