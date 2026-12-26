import { Controller, HttpCode, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { JobsService } from './jobs.service.js';

/** Lets the owner run the timed jobs now, e.g. to test the morning report. */
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Roles('owner')
  @Post('run')
  @HttpCode(200)
  run() {
    return this.jobs.runAll();
  }

  @Roles('owner')
  @Post('morning-report')
  @HttpCode(200)
  morning() {
    return this.jobs.sendMorningReport(true);
  }
}
