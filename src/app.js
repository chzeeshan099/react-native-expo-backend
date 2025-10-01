import express from 'express';
import cors from 'cors';
import authRoutes from './modules/auth/users/router.js';
import stackingRoutes from './modules/stacking/router.js';
import plansRoutes from './modules/binary/plans/router.js';
import Messages from './constants/messages.js';


const app = express();
app.use(cors());
app.use(express.json());

// ✅ Routes
app.use('/api/auth', authRoutes);
app.use('/api/stacking', stackingRoutes);
app.use('/api/binary/plans', plansRoutes);


// ✅ Global error handler — always LAST
app.use((err, req, res, next) => {
    const statusCode = err.code || 500;

    res.status(statusCode).json({
        isSuccess: false,
        code: err.code || 500,
        message: err.message || Messages?.SERVER_ERROR_MESSAGE,
        from: err.from || req.originalUrl,
        params: err.params || null,
    });
});

export default app;
