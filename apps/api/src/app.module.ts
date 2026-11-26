import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { JobsModule } from './jobs/jobs.module';
import { ProfileModule } from './profile/profile.module';
import { ResumesModule } from './resumes/resumes.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [StorageModule, ProfileModule, JobsModule, ResumesModule],
  controllers: [HealthController],
})
export class AppModule {}
