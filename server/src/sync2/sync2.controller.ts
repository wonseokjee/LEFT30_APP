import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthedRequest, JwtAuthGuard } from '../auth/JWT/jwt.authGuard';
import { assertBatchSize } from '../sync/batch';
import { BatchBody } from '../sync/sync.dto';
import { Sync2Service } from './sync2.service';

class Restore2Query {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;
}

// W2 기록 동기화(docs/designs/left30-sync-w2.md). 옛 /sync는 옛 앱을 위해 그대로 둔다.
@UseGuards(JwtAuthGuard)
@Controller('sync2')
export class Sync2Controller {
  constructor(private sync2: Sync2Service) {}

  @Post('items')
  @HttpCode(200)
  items(@Req() req: AuthedRequest, @Body() body: BatchBody) {
    assertBatchSize(body.items);
    return this.sync2.upsertItems(req.user.id, body.items);
  }

  @Post('entries')
  @HttpCode(200)
  entries(@Req() req: AuthedRequest, @Body() body: BatchBody) {
    assertBatchSize(body.items);
    return this.sync2.upsertEntries(req.user.id, body.items);
  }

  @Post('goals')
  @HttpCode(200)
  goals(@Req() req: AuthedRequest, @Body() body: BatchBody) {
    assertBatchSize(body.items);
    return this.sync2.upsertGoals(req.user.id, body.items);
  }

  @Post('blocks')
  @HttpCode(200)
  blocks(@Req() req: AuthedRequest, @Body() body: BatchBody) {
    assertBatchSize(body.items);
    return this.sync2.upsertBlocks(req.user.id, body.items);
  }

  // 복원: 한 페이지씩. cursor가 null이면 끝.
  @Get()
  restore(@Req() req: AuthedRequest, @Query() query: Restore2Query) {
    return this.sync2.restore(req.user.id, query.cursor);
  }
}
