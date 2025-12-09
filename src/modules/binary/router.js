import express from "express";
import planRoutes from "./plans/router.js";
import { getBinaryTree ,getBinaryMyIds, getUserByIDAndPosition } from "./controller.js";

const router = express.Router();

// Plan routes
router.use("/plans", planRoutes);

// Tree API
router.get("/tree/:userId", getBinaryTree);
// My IDS  API
router.post("/getBinaryMyIds", getBinaryMyIds);
router.post("/getUserByIDAndPosition", getUserByIDAndPosition);

export default router;
