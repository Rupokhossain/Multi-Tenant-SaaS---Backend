import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import type z from "zod";
import { AppError } from "../utils/AppError";
import { catchAsync } from "../utils/catchAsync";

export const validateRequest = (zodSchema: z.ZodObject<any>) => {
	return catchAsync((req: Request, _res: Response, next: NextFunction) => {
		const result = zodSchema.safeParse({
			body: req.body,
			query: req.query,
			params: req.params,
			cookies: req.cookies,
		});

		if (!result.success) {
			const message = result.error.issues
				.map((issue) => issue.message)
				.join(", ");
			throw new AppError(httpStatus.BAD_REQUEST, message || "Validation failed");
		}

		if (result.data?.body) {
			req.body = result.data.body;
		}

		next();
	});
};

export default validateRequest;
