import { z } from "zod";

const createCommentSchema = z.object({
	body: z.object({
		body: z
			.string()
			.trim()
			.min(1, "Comment cannot be empty")
			.max(2000, "Comment cannot exceed 2000 characters"),
	}),
});

const updateCommentSchema = z.object({
	body: z.object({
		body: z
			.string()
			.trim()
			.min(1, "Comment cannot be empty")
			.max(2000, "Comment cannot exceed 2000 characters"),
	}),
});

export const commentValidation = {
	createCommentSchema,
	updateCommentSchema,
};