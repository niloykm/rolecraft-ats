import { Controller, Get, Query } from '@nestjs/common';
import type { JobSearchResponse, JobSource } from '@rolecraft/shared';
import { JobsService } from './jobs.service';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get('search')
  async search(
    @Query('q') q?: string,
    @Query('stack') stack?: string,
    @Query('remoteOnly') remoteOnly?: string,
    @Query('source') source?: JobSource | 'all',
    @Query('limit') limit?: string
  ): Promise<JobSearchResponse> {
    const stackList = stack
      ? stack
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    return this.jobsService.search({
      q,
      stack: stackList,
      remoteOnly: remoteOnly === 'true',
      source: source || 'all',
      limit: limit ? Number(limit) : undefined,
    });
  }
}
