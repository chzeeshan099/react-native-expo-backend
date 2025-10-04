import express from "express";
import { getAllPlans, buyPlan } from "./controller.js";
import { validateRequest } from "../../../middleware/validateRequest.js";
import { validateBuyPlansInputs } from "./validation.js";

const router = express.Router();

router.get("/getAllPlans/:userId", getAllPlans); 
router.post("/buy/:userId", buyPlan); 
// router.post("/buy/:userId",validateRequest(validateBuyPlansInputs, "buyPlans"), buyPlan); 

export default router;
