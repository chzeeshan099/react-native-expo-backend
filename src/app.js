import express from 'express';
import cors from 'cors';
import authRoutes from './modules/auth/users/router.js';
import Messages from './constants/messages.js';

import historyRoutes from './modules/history/router.js';
import userRoutes from './modules/user/router.js';

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Routes
app.use('/api/auth', authRoutes);

// History route
app.use('/api/history', historyRoutes);
// user route
app.use('/api/user', userRoutes);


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
