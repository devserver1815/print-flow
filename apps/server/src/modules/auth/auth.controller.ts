import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { sendSuccess, sendError } from '../common/response.util';

export class AuthController {
  private authService = new AuthService();

  public login = async (req: Request, res: Response) => {
    try {
      const { identifier, password } = req.body;
      const result = await this.authService.login(identifier, password);
      return sendSuccess(res, result, 'लगइन सफलतापूर्वक सम्पन्न भयो (Login successful)', 200);
    } catch (err: any) {
      return sendError(res, err.message || 'लगइन असफल भयो', 401);
    }
  };

  public getMe = async (req: Request, res: Response) => {
    try {
      if (!req.user?.id) {
        return sendError(res, 'प्रमाणीकरण आवश्यक छ (Authentication required)', 401);
      }
      const user = await this.authService.getMe(req.user.id);
      return sendSuccess(res, user, 'प्रयोगकर्ता विवरण प्राप्त भयो', 200);
    } catch (err: any) {
      return sendError(res, err.message || 'प्रयोगकर्ता विवरण पाउन सकिएन', 404);
    }
  };

  public logout = async (req: Request, res: Response) => {
    return sendSuccess(res, { loggedOut: true }, 'लगआउट सम्पन्न भयो', 200);
  };

  public changePassword = async (req: Request, res: Response) => {
    try {
      if (!req.user?.id) return sendError(res, 'Authentication required', 401);
      await this.authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
      return sendSuccess(res, null, 'Password changed successfully');
    } catch (err: any) { return sendError(res, err.message || 'Password change failed', 400); }
  };
}
