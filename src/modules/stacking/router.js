import express from 'express';
import { getTeamStats, miningController,getAllMiningPlans,buyMiningPlan } from './controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { validateGetTeamStatsInputs, validateMiningInputs } from './validation.js';
const router = express.Router();

router.post("/mining-start", validateRequest(validateMiningInputs, "mining"), miningController);
router.post("/getTeamStats", validateRequest(validateGetTeamStatsInputs, "GetTeamStats"), getTeamStats);
router.post("/getAllStackingPlans", getAllMiningPlans);
router.post("/buyStackingPlans", buyMiningPlan);

export default router;