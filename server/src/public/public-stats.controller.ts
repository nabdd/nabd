import { Controller, Get } from '@nestjs/common'
import { Public } from '../common/auth.decorators'
import { DatabaseService } from '../database/database.service'
import { EXPIRES_AFTER_HOURS } from '../requests/requests.service'

/** Totals for the landing page. Counts only, nothing that identifies a donor or a hospital's patients. */
@Public()
@Controller('public')
export class PublicStatsController {
  constructor(private readonly db: DatabaseService) {}

  @Get('stats')
  stats() {
    const donors = this.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM donors WHERE verified = 1 AND status != 'opted_out'")!.n
    const fulfilled = this.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM requests WHERE status = 'fulfilled'")!.n
    const hospitals = this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM hospitals')!.n
    // Requests past their window count as closed even if no hospital has opened the dashboard since.
    const urgentCutoff = new Date(Date.now() - EXPIRES_AFTER_HOURS.urgent * 3_600_000).toISOString()
    const urgentOpen = this.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM requests WHERE status = 'open' AND urgency = 'urgent' AND created_at >= ?",
      urgentCutoff,
    )!.n
    const replies = this.db.all<{ sent_at: string; replied_at: string }>(
      'SELECT sent_at, replied_at FROM request_donors WHERE replied_at IS NOT NULL AND sent_at >= ?',
      new Date(Date.now() - 30 * 86_400_000).toISOString(),
    )
    const avg = replies.length
      ? replies.reduce((s, x) => s + (new Date(x.replied_at).getTime() - new Date(x.sent_at).getTime()), 0) / replies.length / 60_000
      : null
    return { donors, fulfilled, hospitals, urgentOpen, avgFirstReplyMin: avg == null ? null : Math.round(avg) }
  }
}
