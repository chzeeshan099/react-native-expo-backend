import express from 'express';
import { miningController } from './controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { validateMiningInputs } from './validation.js';
const router = express.Router();

router.post("/mining-start", validateRequest(validateMiningInputs, "mining"), miningController);



export default router;