import express from 'express';
import { miningController } from './controller.js';
const router = express.Router();

router.post("/mining-start", miningController);



export default router;