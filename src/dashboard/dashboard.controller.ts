import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { join } from 'path';
import * as fs from 'fs';

@Controller()
export class DashboardController {
  private readonly htmlPath: string;

  constructor() {
    // Try multiple possible paths
    const candidates = [
      join(__dirname, '..', 'public', 'index.html'),
      join(__dirname, '..', '..', 'src', 'public', 'index.html'),
      join(process.cwd(), 'src', 'public', 'index.html'),
    ];

    this.htmlPath = candidates.find((p) => fs.existsSync(p)) || candidates[2];
  }

  @Get('/')
  serveDashboard(@Res() res: Response): void {
    if (fs.existsSync(this.htmlPath)) {
      res.sendFile(this.htmlPath);
    } else {
      res.status(200).send(`
        <html><body style="background:#0f1117;color:#e1e4e8;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
          <div style="text-align:center">
            <h1>🚗 Driver Allocation System</h1>
            <p>API is running. Dashboard file not found at expected path.</p>
            <p style="color:#8b949e;font-size:13px;">Tried: ${this.htmlPath}</p>
            <p><a href="/api/v1/health" style="color:#58a6ff;">Health Check →</a></p>
          </div>
        </body></html>
      `);
    }
  }
}
