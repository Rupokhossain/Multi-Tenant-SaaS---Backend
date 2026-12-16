import cookieParser from "cookie-parser";
import cors from "cors";
import express, {
	type Application,
	type Request,
	type Response,
} from "express";
import config from "./app/config";
import { globalErrorHandler } from "./app/middlewares/globalErrorHandler";
import { notFound } from "./app/middlewares/notFound";
import router from "./app/routes";

const app: Application = express();

app.use(
	cors({
		origin: config.frontend_url || true,
		credentials: true,
	}),
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1", router);

app.get("/", (_req: Request, res: Response) => {
	res.status(200).json({
		success: true,
		message: "SprintDesk Multi-Tenant SaaS API Server is Running!",
	});
});

app.use(notFound);
app.use(globalErrorHandler);

export default app;
