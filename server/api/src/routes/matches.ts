import type { FastifyInstance } from "fastify";
import {
  createMatchController,
  getMatchController,
  passActionController,
  playCardController,
  getMatchStateController,
  leaveMatchController,
  submitDecisionController,
} from "../controllers/matchController.js";
import {
  cancelOnlineMatchController,
  createOnlineMatchController,
  getOnlineMatchController,
  joinOnlineMatchController,
} from "../controllers/onlineController.js";

export async function matchRoutes(app: FastifyInstance) {
  app.post("/matches", createMatchController);
  app.get("/matches/:matchId", getMatchController);
  app.post("/matches/:matchId/actions/pass", passActionController);
  app.post("/matches/:matchId/actions/play-card", playCardController);
  app.post("/matches/:matchId/actions/decision", submitDecisionController);
  app.get("/matches/:matchId/state", getMatchStateController);
  app.post("/matches/:matchId/leave", leaveMatchController);

  // Online (two-device) matches: host with a deck, share the code, join with a deck.
  app.post("/online-matches", createOnlineMatchController);
  app.get("/online-matches/:code", getOnlineMatchController);
  app.post("/online-matches/:code/join", joinOnlineMatchController);
  app.post("/online-matches/:code/cancel", cancelOnlineMatchController);
}