import express from 'express';
import { getTeamStats, miningController } from './controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { validateGetTeamStatsInputs, validateMiningInputs } from './validation.js';
const router = express.Router();

router.post("/mining-start", validateRequest(validateMiningInputs, "mining"), miningController);
router.post("/getTeamStats", validateRequest(validateGetTeamStatsInputs, "GetTeamStats"), getTeamStats);




export default router;