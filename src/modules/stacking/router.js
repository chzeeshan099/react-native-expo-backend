import express from 'express';
import { getTeamStats, miningController,getAllStackingPlansWithTeamData, miningTimerController, buyStackingPlan } from './controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { validateGetTeamStatsInputs, validateMiningInputs , validateAllStackingPlansWithTeamData } from './validation.js';
const router = express.Router();

// router.post("/mining-start", validateRequest(validateMiningInputs, "mining"), miningController);
router.get("/mining-time",  miningTimerController);
router.post("/mining-start",  miningController);
router.post("/getTeamStats", validateRequest(validateGetTeamStatsInputs, "GetTeamStats"), getTeamStats);
router.post("/getAllStackingPlansWithTeamData", validateRequest(validateAllStackingPlansWithTeamData, "getAllStackingPlansWithTeamData"), getAllStackingPlansWithTeamData);
// router.post("/buyStackingPlans", buyMiningPlan);


// 🟢 Buy Stacking Plan
router.post("/buyStackingPlan", buyStackingPlan);

export default router;