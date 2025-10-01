import express from "express";
import { getAllPlans, buyPlan } from "./controller.js";

const router = express.Router();

router.get("/getAllPlans", getAllPlans); 
router.post("/buy", buyPlan); 

export default router;
