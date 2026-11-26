import { IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import type { CandidateProfile, JobSource, TailorResumeRequest } from '@rolecraft/shared';

export class TailorResumeDto implements TailorResumeRequest {
  @IsOptional()
  @IsString()
  jobId?: string;

  @IsString()
  @MinLength(2)
  jobTitle!: string;

  @IsString()
  @MinLength(1)
  company!: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  jobUrl?: string;

  @IsString()
  @MinLength(20)
  jobDescription!: string;

  @IsOptional()
  @IsString()
  source?: JobSource;

  @IsOptional()
  @IsObject()
  profile?: CandidateProfile;
}
