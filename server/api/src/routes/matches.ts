import type { FastifyInstance } from "fastify";
import {
  createMatchController,
  getMatchController,
  passActionController,
  playCardController,
  getMatchStateController,
  submitDecisionController,
} from "../controllers/matchController.js";

export async function matchRoutes(app: FastifyInstance) {
  app.post("/matches", createMatchController);
  app.get("/matches/:matchId", getMatchController);
  app.post("/matches/:matchId/actions/pass", passActionController);
  app.post("/matches/:matchId/actions/play-card", playCardController);
  app.post("/matches/:matchId/actions/decision", submitDecisionController);
  app.get("/matches/:matchId/state", getMatchStateController);
}