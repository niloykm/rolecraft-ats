import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import type { TailoredVersion } from '@rolecraft/shared';
import { TailorResumeDto } from './dto/tailor-resume.dto';
import { ResumesService } from './resumes.service';

@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post('tailor')
  async tailor(@Body() dto: TailorResumeDto): Promise<TailoredVersion> {
    return this.resumesService.tailor(dto);
  }

  @Get('versions')
  getVersions(): { versions: TailoredVersion[] } {
    return { versions: this.resumesService.getVersions() };
  }

  @Delete('versions/:id')
  deleteVersion(@Param('id') id: string): { deleted: boolean; id: string } {
    return this.resumesService.deleteVersion(id);
  }
}
