import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@rolecraft/shared';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
      timestamp: new Date().toISOString(),
    };
  }
}
