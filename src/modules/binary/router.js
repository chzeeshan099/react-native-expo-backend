import express from "express";
import planRoutes from "./plans/router.js";
import { getBinaryTree ,getBinaryMyIds, getUserByIDAndPosition, getNodesByPositionAndLevel } from "./controller.js";

const router = express.Router();

// Plan routes
router.use("/plans", planRoutes);

// Tree API
router.post("/tree", getBinaryTree);
// My IDS  API
router.post("/getBinaryMyIds", getBinaryMyIds);
router.post("/getUserByIDAndPosition", getUserByIDAndPosition);
router.post("/getNodesByPositionAndLevel", getNodesByPositionAndLevel);

export default router;
