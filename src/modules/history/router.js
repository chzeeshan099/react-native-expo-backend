import express from 'express';
const router = express.Router();
import { createHistory, getUserHistory, deleteHistory } from './controller.js';

router.post('/createUserHistory', createHistory);
router.get('/getUserHistory/:userId', getUserHistory)
router.delete("/deleteHistory/:id", deleteHistory);

export default router;
