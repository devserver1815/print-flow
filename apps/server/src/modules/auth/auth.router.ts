import { Router } from 'express';
import { AuthController } from './auth.controller';

export const authRouter = Router();
const controller = new AuthController();

authRouter.post('/login', controller.login);
authRouter.get('/me', controller.getMe);
authRouter.post('/logout', controller.logout);
authRouter.post('/change-password', controller.changePassword);
