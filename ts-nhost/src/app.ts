import express, { Application, NextFunction, Request, Response } from "express";
import cors from "cors";
import todoRoutes from "./routes/todoRoutes";
import userRoutes from "./routes/userRoutes";
import {
  MissingConfigError,
  getGraphqlEndpoint,
  warnIfUnconfigured,
} from "./config";

const app: Application = express();

app.use(cors());
app.use(express.json());

// Return a clear 503 instead of crashing when nhost isn't configured.
const requireNhostConfig = (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    getGraphqlEndpoint();
    next();
  } catch (err) {
    if (err instanceof MissingConfigError) {
      return res.status(503).json({ error: err.message });
    }
    next(err);
  }
};

app.use("/todos", requireNhostConfig, todoRoutes);

app.use("/users", requireNhostConfig, userRoutes);

// Start the server
const PORT = process.env.PORT || 3000;

warnIfUnconfigured();

app.listen(PORT, () => {
  console.log(`Server is live at Port: ${PORT}🚀`);
});
