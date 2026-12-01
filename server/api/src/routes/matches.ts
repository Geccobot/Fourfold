import type { FastifyInstance } from "fastify";
import {
  createMatchController,
  getMatchController,
  passActionController,
  playCardController,
  getMatchStateController,
} from "../controllers/matchController.js";

export async function matchRoutes(app: FastifyInstance) {
  app.post("/matches", createMatchController);
  app.get("/matches/:matchId", getMatchController);
  app.post("/matches/:matchId/actions/pass", passActionController);
  app.post("/matches/:matchId/actions/play-card", playCardController);
  app.get("/matches/:matchId/state", getMatchStateController);
}