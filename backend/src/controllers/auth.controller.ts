import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';

export class AuthController {

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ message: 'Email and password are required' });
        return;
      }
      const result = await AuthService.login(email, password);

      res.status(200).json({
        message: 'Login successful',
        ...result
      });
    } catch (error: any) {

      if (error.message === 'email or password is incorrect' || error.message === 'Account is disabled') {
        res.status(401).json({ message: error.message });
        return;
      }
      console.error('Login Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /** Logged-in user's own info (read-only; any role). */
  static async me(req: Request, res: Response): Promise<void> {
    const user = (req as any).user;
    if (!user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    res.status(200).json({
      data: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  }

  static async logout(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id;

      if (!userId) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }

      await AuthService.logout(userId);

      res.status(200).json({
        message: 'Logout successful',
      });
    } catch (error) {
      console.error('Logout Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }
}