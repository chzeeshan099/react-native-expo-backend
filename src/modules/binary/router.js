import express from "express";
import planRoutes from "./plans/router.js";
import { getBinaryTree } from "./controller.js";

const router = express.Router();

// Plan routes
router.use("/plans", planRoutes);

// Tree API
router.get("/tree", getBinaryTree);

export default router;
