import { Module } from '@nestjs/common';
import { AuthJWTModule } from '../auth/JWT/auth.jwt.module';
import { Sync2Controller } from './sync2.controller';
import { Sync2Service } from './sync2.service';

@Module({
  imports: [AuthJWTModule],
  controllers: [Sync2Controller],
  providers: [Sync2Service],
})
export class Sync2Module {}
