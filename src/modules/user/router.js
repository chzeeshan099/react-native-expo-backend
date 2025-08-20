import express from 'express';
const router = express.Router();
import  {getAllUsers}  from './controller.js';

router.get('/getAllUsers',getAllUsers)

export default router;
