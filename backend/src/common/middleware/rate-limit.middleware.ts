import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private requests = new Map<string, { count: number, resetTime: number }>();
  private readonly LIMIT = 100; // max requests
  private readonly WINDOW = 60 * 1000; // 1 minute window

  use(req: Request, res: Response, next: NextFunction) {
    const ip = req.ip;
    const now = Date.now();
    
    let record = this.requests.get(ip);
    
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + this.WINDOW };
    } else {
      record.count++;
    }
    
    this.requests.set(ip, record);
    
    if (record.count > this.LIMIT) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests, please try again later.',
      });
    }
    
    next();
  }
}
