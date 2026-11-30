import type { FastifyPluginAsync } from "fastify";
import { prisma } from "@fourfold/database";

const databaseRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;

      return {
        status: "connected",
        database: "postgresql",
      };
    } catch (error) {
      app.log.error(error);

      return {
        status: "error",
        database: "postgresql",
      };
    }
  });
};

export default databaseRoutes;